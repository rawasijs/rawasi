import { Inject, Injectable } from '@nestjs/common';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { AMOUNT_MIN, newReference, newToken, openKey } from './common/link';
import type {
  IPaymentLinks,
  PaymentKind,
  PaymentSubject,
} from './interfaces/payment-links.interface';
import {
  PAYMENT_LINKS_REPOSITORY,
  type IPaymentLinksRepository,
  type LinkRow,
} from './interfaces/payment-links.repository.interface';
import { payUrl } from './urls';

/** Tries when another makes the same record's link at the same moment. */
const RETRIES = 3;

/** The kinds of records the app's modules ask money for, and the asking itself. */
@Injectable()
export class PaymentLinksRegistry implements IPaymentLinks {
  private readonly known = new Map<string, PaymentKind>();

  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  kind(key: string, kind: PaymentKind): void {
    this.known.set(key, kind);
  }
  kinds(): ReadonlyMap<string, PaymentKind> {
    return this.known;
  }

  async ask(
    subject: PaymentSubject & { kind: string; createdById?: string | null },
  ): Promise<{ id: string; url: string } | null> {
    const { link } = await this.askedFor(subject);
    return link && { id: link.id, url: payUrl(this.env, link.token) };
  }

  async stateOf(scopeId: string, kind: string, subjectId: string) {
    const link =
      (await this.repo.openOf(openKey(scopeId, kind, subjectId))) ??
      (await this.repo.latestOf(scopeId, kind, subjectId));
    return link && { id: link.id, status: link.status };
  }

  /** The record's link, and whether it was made now. */
  async askedFor({
    scopeId,
    kind,
    subjectId,
    createdById = null,
  }: PaymentSubject & { kind: string; createdById?: string | null }): Promise<{
    link: LinkRow | null;
    made: boolean;
  }> {
    const asked = await this.known.get(kind)?.read({ scopeId, subjectId });
    if (!asked || asked.amount < AMOUNT_MIN) return { link: null, made: false };
    const openOf = openKey(scopeId, kind, subjectId);
    for (let i = 0; i < RETRIES; i++) {
      const open = await this.repo.openOf(openOf);
      if (open && open.status !== 'pending')
        throw AppError.conflict(ERROR_CODES.PAYMENT_LINK_PAID, 'It was paid already');
      if (open?.amount === asked.amount) return { link: open, made: false };
      const link = await this.repo.create(
        {
          ...{ scopeId, subjectType: kind, subjectId, openOf, createdById, payBy: null },
          ...{ reference: newReference(), token: newToken() },
          payerName: asked.payerName,
          payerPhone: asked.payerPhone ?? null,
          payerEmail: asked.payerEmail ?? null,
          description: asked.description.slice(0, 200),
          amount: asked.amount,
        },
        open?.id,
      );
      if (link) return { link, made: true };
    }
    throw AppError.conflict(ERROR_CODES.CONFLICT, 'Its link is being made: try again');
  }
}
