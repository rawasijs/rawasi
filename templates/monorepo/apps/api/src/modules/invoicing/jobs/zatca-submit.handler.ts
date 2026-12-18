import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { isLocale } from '@rawasi/shared';
import { submissionOf } from '@rawasi/zatca';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import type { Prisma } from '../../../generated/prisma';
import {
  INVOICING_REPOSITORY,
  type IInvoicingRepository,
  type InvoiceRow,
} from '../interfaces/invoicing.repository.interface';
import { ZATCA_UNITS, type ZatcaUnits } from '../zatca';
import { ZATCA_SUBMIT, type ZatcaSubmitData } from './zatca-submit.job';

const messages = (list: { code: string; message: string }[]) =>
  list.map(({ code, message }) => ({ code, message }));

/**
 * Sends one signed document and keeps what ZATCA said: a cleared document's XML and QR are
 * ZATCA's own from then on. A refusal is kept with its errors (the document stays issued: it is
 * corrected by a credit note). No answer throws, and the queue tries again.
 */
@Injectable()
@HandlesJob(ZATCA_SUBMIT)
export class ZatcaSubmitHandler implements JobHandler<ZatcaSubmitData> {
  private readonly logger = new Logger(ZatcaSubmitHandler.name);

  constructor(
    @Inject(INVOICING_REPOSITORY) private readonly repo: IInvoicingRepository,
    @Inject(ZATCA_UNITS) private readonly units: ZatcaUnits,
    @Inject(CLOCK) private readonly now: Clock,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ sellerId, invoiceId }: ZatcaSubmitData, ctx: JobContext): Promise<void> {
    const invoice = await this.repo.find(sellerId, invoiceId);
    if (invoice?.zatcaStatus !== 'pending' || !invoice.zatcaXml || !invoice.zatcaHash) return;
    const sent = await this.units(sellerId).submit({
      type: invoice.type === 'standard' ? 'STANDARD' : 'SIMPLIFIED',
      submission: submissionOf(
        { xml: invoice.zatcaXml, invoiceHash: invoice.zatcaHash },
        invoice.zatcaUuid!,
      ),
    });
    const errors = messages(sent.result.errors);
    const warnings = messages(sent.result.warnings);
    const zatcaErrors = { errors, warnings } as unknown as Prisma.InputJsonValue;
    if (sent.status === 'REJECTED') {
      this.logger.warn(`${ctx.name} #${ctx.id}: ZATCA rejected ${invoice.number ?? invoice.id}`);
      await this.repo.update(sellerId, invoice.id, {
        zatcaStatus: 'rejected',
        zatcaErrors,
        zatcaSentAt: this.now(),
      });
      await this.tellIssuer(invoice, errors[0]?.message ?? 'ZATCA');
      return;
    }
    await this.repo.update(sellerId, invoice.id, {
      zatcaStatus: sent.status === 'CLEARED' ? 'cleared' : 'reported',
      zatcaErrors,
      zatcaSentAt: this.now(),
      ...(sent.status === 'CLEARED' && sent.clearedXml ? { zatcaXml: sent.clearedXml } : {}),
      ...(sent.status === 'CLEARED' && sent.qr ? { qr: sent.qr } : {}),
    });
  }

  /** The person who issued a rejected document hears of it: it needs a credit note. */
  private async tellIssuer(invoice: InvoiceRow, reason: string): Promise<void> {
    const person = invoice.issuedById ? await this.repo.person(invoice.issuedById) : null;
    if (!person) return;
    await this.notifier.notify({
      templateKey: TEMPLATES.zatcaRejected.key,
      recipient: {
        userId: person.id,
        email: person.email,
        locale: isLocale(person.locale) ? person.locale : 'ar',
      },
      vars: {
        app: this.env.APP_NAME,
        number: invoice.number ?? '',
        reason,
        invoiceId: invoice.id,
        link: `${this.env.APP_URL}/invoicing/${invoice.id}`,
      },
      subject: { type: 'invoicing-invoices', id: invoice.id },
    });
  }
}
