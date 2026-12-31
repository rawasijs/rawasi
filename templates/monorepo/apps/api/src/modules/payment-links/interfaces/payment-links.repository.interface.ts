import type { PaymentReference } from '@rawasi/payments';
import type { LinkStatus, RefundStatus } from '../common/link';

export const PAYMENT_LINKS_REPOSITORY = Symbol('PAYMENT_LINKS_REPOSITORY');

export interface Named {
  id: string;
  name: string;
}
export interface LinkRow {
  id: string;
  scopeId: string;
  reference: string;
  token: string;
  subjectType: string | null;
  subjectId: string | null;
  payerName: string;
  payerPhone: string | null;
  payerEmail: string | null;
  description: string;
  amount: number;
  status: LinkStatus;
  payBy: Date | null;
  paidAt: Date | null;
  paidVia: 'gateway' | 'manual' | null;
  paidNote: string | null;
  provider: string | null;
  providerPaymentId: string | null;
  providerReference: PaymentReference | null;
  refundedAmount: number;
  createdBy: Named | null;
  createdAt: Date;
}
export interface AttemptRow {
  id: string;
  linkId: string;
  provider: string;
  providerPaymentId: string;
  reference: PaymentReference;
  status: 'open' | 'paid' | 'extra';
  createdAt: Date;
}
export interface RefundRow {
  id: string;
  linkId: string;
  amount: number;
  reason: string;
  status: RefundStatus;
  problem: string | null;
  requestedBy: Named | null;
  createdAt: Date;
  settledAt: Date | null;
}
export interface PayerHistory {
  since: Date;
  paid: number;
  firstPaidAt: Date | null;
  lastPaidAt: Date | null;
}
export interface GatewayRow {
  provider: string;
  values: Record<string, string>;
  secret: string | null;
  active: boolean;
}

export type NewLink = Pick<
  LinkRow,
  | 'scopeId'
  | 'reference'
  | 'token'
  | 'subjectType'
  | 'subjectId'
  | 'payerName'
  | 'payerPhone'
  | 'payerEmail'
  | 'description'
  | 'amount'
  | 'payBy'
> & { createdById: string | null; openOf: string | null };

export interface LinkFilter {
  search?: string;
  status?: LinkStatus;
  subject?: { type: string; id: string };
  /** The kinds of records whose links are not shown: the person may not see those records. */
  without?: readonly string[];
}
/** What paid a link. */
export type Payment =
  | { via: 'manual'; note: string | null }
  | {
      via: 'gateway';
      attemptId: string;
      provider: string;
      providerPaymentId: string;
      reference: PaymentReference;
    };

export interface IPaymentLinksRepository {
  page(
    scopeId: string,
    f: LinkFilter,
    p: { skip: number; take: number },
  ): Promise<{ rows: LinkRow[]; total: number }>;
  /** What waits to be paid, and what came since `since`, less what was given back of it. */
  summary(
    scopeId: string,
    since: Date,
    without: readonly string[],
  ): Promise<{
    pending: { count: number; amount: number };
    paid: { count: number; amount: number };
  }>;
  find(scopeId: string, id: string): Promise<LinkRow | null>;
  byId(id: string): Promise<LinkRow | null>;
  byToken(token: string): Promise<LinkRow | null>;
  /** The record's link that waits or is paid. */
  openOf(key: string): Promise<LinkRow | null>;
  latestOf(scopeId: string, subjectType: string, subjectId: string): Promise<LinkRow | null>;
  /** Made, and the one it takes the place of cancelled with it. Null when another was made first. */
  create(link: NewLink, instead?: string): Promise<LinkRow | null>;
  /** Only one that waits: false when it was paid or cancelled first. */
  cancel(id: string): Promise<boolean>;

  addAttempt(a: Omit<AttemptRow, 'id' | 'status' | 'createdAt'>): Promise<string>;
  attempts(linkId: string, take: number): Promise<AttemptRow[]>;
  attempt(id: string): Promise<AttemptRow | null>;
  attemptOf(scopeId: string, provider: string, paymentId: string): Promise<AttemptRow | null>;
  /**
   * Marks it paid, once. `extra`: it was paid already another way, so this money is to be given
   * back; `nothing`: this very payment was counted before.
   */
  pay(id: string, by: Payment, at: Date): Promise<'paid' | 'extra' | 'nothing'>;

  /** Null when less than that is left of it. */
  addRefund(
    linkId: string,
    r: { amount: number; reason: string; requestedById: string },
  ): Promise<RefundRow | null>;
  refunds(linkId: string): Promise<RefundRow[]>;
  refund(id: string): Promise<RefundRow | null>;
  dropRefund(id: string): Promise<void>;
  /** From one of these states only: false when it was in none. `done` counts its money. */
  moveRefund(
    id: string,
    from: readonly RefundStatus[],
    to: RefundStatus,
    more?: { problem?: string | null; at?: Date },
  ): Promise<boolean>;

  gateways(scopeId: string): Promise<GatewayRow[]>;
  /** Kept and put in use: in the place of the one that is, or `beside` it. */
  saveGateway(scopeId: string, g: Omit<GatewayRow, 'active'>, beside: boolean): Promise<void>;
  /** One, or all, no longer in use: what is kept stays, for the refunds of what it took. */
  turnOff(scopeId: string, provider?: string): Promise<void>;
  /** What this link's payer, by their mobile or email, paid here before. */
  payerHistory(link: LinkRow): Promise<PayerHistory>;

  /** Who asks for the money, as its payer reads it. */
  scopeName(scopeId: string): Promise<string | null>;
  person(id: string): Promise<{ id: string; email: string; locale: string } | null>;
}
