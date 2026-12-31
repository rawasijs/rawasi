import type { Localized } from '@rawasi/shared';

/** Asks for a record's money from any module: `@Inject(PAYMENT_LINKS)`. */
export const PAYMENT_LINKS = Symbol('PAYMENT_LINKS');

export interface PaymentSubject {
  scopeId: string;
  subjectId: string;
}

/** What is asked for a record, read from it when it is asked: nobody types it. */
export interface PaymentAsked {
  payerName: string;
  payerPhone?: string | null;
  payerEmail?: string | null;
  /** What is paid for, as the payer reads it. */
  description: string;
  /** Halalas, VAT included. */
  amount: number;
}

/** A kind of record of the project's own that people pay for from a link. */
export interface PaymentKind {
  label: Localized;
  /** The key a person needs, besides `payment-links:*`, to see its links or make one. */
  permission: string;
  /** Its page in the web app. */
  page(subjectId: string): string;
  /** Null when it is not there, or there is nothing to pay. */
  read(subject: PaymentSubject): Promise<PaymentAsked | null>;
  /**
   * What happens once it is paid, and once money is given back. Each is run by a job and tried
   * again when it throws, so each must bear being run twice.
   */
  paid?(subject: PaymentSubject & { linkId: string; amount: number }): Promise<void>;
  refunded?(subject: PaymentSubject & { linkId: string; amount: number }): Promise<void>;
}

export interface IPaymentLinks {
  /** Called once by the module that owns the records, as it starts. */
  kind(key: string, kind: PaymentKind): void;
  /**
   * The record's link: the one that waits already, or a new one (what it comes to changed). Null
   * when there is nothing to pay; PAYMENT_LINK_PAID when it was paid already.
   */
  ask(
    subject: PaymentSubject & { kind: string; createdById?: string | null },
  ): Promise<{ id: string; url: string } | null>;
  /** How the record's link stands: the one that waits or is paid, else the last. */
  stateOf(
    scopeId: string,
    kind: string,
    subjectId: string,
  ): Promise<{ id: string; status: 'pending' | 'paid' | 'refunded' | 'cancelled' } | null>;
}
