import { createHash, randomBytes } from 'node:crypto';
import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  isRecord,
  jsonObject,
  refusal,
  refuseSaveCard,
  requireDetails,
  sameSecret,
  text,
  type Transport,
} from './http';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentErrorCode,
  type PaymentEvent,
  type PaymentOutcome,
  type PaymentProvider,
  type PaymentReference,
  type PaymentSession,
  type RefundInput,
  type RefundResult,
  type WebhookHeaders,
} from './types';

/** Amazon Payment Services' (PayFort) payment page and API, in the sandbox and live. */
export const APS_HOSTS = {
  test: {
    page: 'https://sbcheckout.payfort.com/FortAPI/paymentPage',
    api: 'https://sbpaymentservices.payfort.com/FortAPI/paymentApi',
  },
  live: {
    page: 'https://checkout.payfort.com/FortAPI/paymentPage',
    api: 'https://paymentservices.payfort.com/FortAPI/paymentApi',
  },
} as const;

export type ApsShaType = 'sha256' | 'sha512';

export interface ApsConfig extends Transport {
  accessCode: string;
  merchantIdentifier: string;
  /** The SHA request phrase: it signs what is sent. */
  requestPhrase: string;
  /** The SHA response phrase: it signs what APS sends back, webhooks included. */
  responsePhrase: string;
  /** The SHA type set in APS' security settings: `sha256` (the default) or `sha512`. */
  shaType?: ApsShaType;
  /** The sandbox. */
  test?: boolean;
}

/**
 * What an APS transaction status means: `14` purchase success, `04` capture success, `06`
 * refund success (after it was paid); `13` purchase failure; `19` pending, `20` on hold, `15`
 * uncertain, `40` in review: wait.
 */
export function apsOutcome(status: string): Exclude<PaymentOutcome, 'ignored'> {
  if (status === '14' || status === '04' || status === '06') return 'succeeded';
  if (status === '19' || status === '20' || status === '15' || status === '40') return 'pending';
  return 'failed';
}

/**
 * APS' signature: the phrase, then every parameter but `signature` as `name=value`, sorted by
 * name with nothing between them, then the phrase again, hashed. Null values are left out; empty
 * ones are kept.
 */
export function apsSignature(
  params: Record<string, unknown>,
  phrase: string,
  shaType: ApsShaType = 'sha256',
): string {
  const pairs = Object.keys(params)
    .filter((name) => name !== 'signature' && params[name] !== null && params[name] !== undefined)
    .sort()
    .map((name) => `${name}=${apsValue(params[name])}`)
    .join('');
  return createHash(shaType).update(`${phrase}${pairs}${phrase}`, 'utf8').digest('hex');
}

/**
 * Amazon Payment Services (PayFort): mada, Visa, Mastercard, Apple Pay and STC Pay on its hosted
 * checkout, which the payer's browser reaches by posting a signed form. Every payment goes by a
 * merchant reference made here from yours, unique as APS needs. APS signs what it sends with the
 * response phrase, webhooks included, so a webhook is believed as it comes.
 */
export class Aps implements PaymentProvider {
  readonly provider = 'aps';

  constructor(private readonly config: ApsConfig) {}

  private get hosts() {
    return this.config.test ? APS_HOSTS.test : APS_HOSTS.live;
  }

  createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    return new Promise((resolve) => resolve(this.signedForm(input)));
  }

  private signedForm(input: CreatePaymentInput): PaymentSession {
    refuseSaveCard(this.provider, input);
    requireDetails(this.provider, [!input.customer?.email?.trim() && 'the payer’s email']);
    this.configured();
    const reference = `${input.orderReference.replace(/[^A-Za-z0-9_.-]/g, '-').slice(0, 31)}-${randomBytes(4).toString('hex')}`;
    const fields: Record<string, string> = {
      command: 'PURCHASE',
      access_code: this.config.accessCode,
      merchant_identifier: this.config.merchantIdentifier,
      merchant_reference: reference,
      amount: String(input.amount),
      currency: (input.currency ?? DEFAULT_CURRENCY).toUpperCase(),
      language: input.locale ?? 'ar',
      customer_email: input.customer?.email?.trim() ?? '',
      ...(input.returnUrl ? { return_url: input.returnUrl } : {}),
      ...(input.description ? { order_description: input.description.slice(0, 150) } : {}),
      ...(input.method ? { payment_option: input.method } : {}),
    };
    fields.signature = apsSignature(fields, this.config.requestPhrase, this.config.shaType);
    return {
      id: reference,
      reference: { merchantReference: reference },
      form: { action: this.hosts.page, fields },
    };
  }

  /** APS' check status: the last operation on the payment, and what it took. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    const { status, ok, body } = await this.call({
      query_command: 'CHECK_STATUS',
      merchant_reference: paymentId,
      language: 'en',
    });
    const queryStatus = text(isRecord(body) ? body.status : undefined);
    if (!ok || !isRecord(body) || !queryStatus) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        apsSaid,
      );
    }
    // The query itself failed: APS has no transaction under it, so the payer has not paid.
    if (queryStatus !== '12') {
      return {
        eventId: `${paymentId}:none`,
        eventType: text(body.response_code) ?? queryStatus,
        paymentId,
        outcome: 'pending',
        reference,
        payload: body,
      };
    }
    const transactionStatus = text(body.transaction_status) ?? '';
    const fortId = text(body.fort_id);
    const captured = Number(text(body.captured_amount));
    return {
      eventId: `${paymentId}:${transactionStatus}`,
      eventType: text(body.transaction_code) ?? transactionStatus,
      paymentId,
      outcome: apsOutcome(transactionStatus),
      ...(Number.isSafeInteger(captured) && captured > 0 ? { amount: captured } : {}),
      reference: { ...reference, merchantReference: paymentId, ...(fortId ? { fortId } : {}) },
      payload: body,
    };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    const merchantReference = input.reference.merchantReference;
    if (!merchantReference) {
      throw new PaymentError(
        'REFUND_FAILED',
        this.provider,
        'the reference has no merchant reference',
      );
    }
    const { status, ok, body } = await this.call(
      {
        command: 'REFUND',
        merchant_reference: merchantReference,
        amount: String(input.amount),
        currency: (input.currency ?? DEFAULT_CURRENCY).toUpperCase(),
        language: 'en',
        maintenance_reference: input.refundReference.replace(/[^A-Za-z0-9_.-]/g, '-').slice(0, 200),
        ...(input.reference.fortId ? { fort_id: input.reference.fortId } : {}),
      },
      'REFUND_OUTCOME_UNKNOWN',
    );
    const state = text(isRecord(body) ? body.status : undefined);
    const id = text(isRecord(body) ? body.fort_id : undefined) ?? input.refundReference;
    if (ok && state === '06') return { id, status: 'succeeded' };
    if (ok && state === '19') return { id, status: 'pending' };
    throw refusal(
      this.provider,
      ok && !state ? 'REFUND_OUTCOME_UNKNOWN' : 'REFUND_FAILED',
      ok && !state ? 'did not say what became of the refund' : 'refused the refund',
      status,
      body,
      apsSaid,
    );
  }

  /** APS' transaction feedback and notifications (JSON), signed with the response phrase. */
  verifyWebhook(rawBody: Buffer | string, headers: WebhookHeaders): Promise<PaymentEvent | null> {
    return new Promise((resolve) => resolve(this.readWebhook(rawBody, headers)));
  }

  private readWebhook(rawBody: Buffer | string, _headers: WebhookHeaders): PaymentEvent | null {
    const feedback = jsonObject(rawBody);
    if (!feedback || !this.config.responsePhrase) return null;
    const expected = apsSignature(feedback, this.config.responsePhrase, this.config.shaType);
    if (!sameSecret(text(feedback.signature)?.toLowerCase(), expected)) return null;
    const reference = text(feedback.merchant_reference) ?? '';
    const status = text(feedback.status) ?? '';
    // Only a purchase says anything about a payment; a refund, capture or void is acknowledged.
    if (text(feedback.command) !== 'PURCHASE' || !reference) {
      return {
        eventId: `${text(feedback.command) ?? 'feedback'}:${reference}:${status}:${text(feedback.fort_id) ?? ''}`,
        eventType: text(feedback.response_code) ?? status,
        outcome: 'ignored',
        payload: feedback,
      };
    }
    const amount = Number(text(feedback.amount));
    const fortId = text(feedback.fort_id);
    return {
      eventId: `${reference}:${status}`,
      eventType: text(feedback.response_code) ?? status,
      paymentId: reference,
      outcome: apsOutcome(status),
      ...(Number.isSafeInteger(amount) ? { amount } : {}),
      currency: text(feedback.currency)?.toUpperCase(),
      reference: { merchantReference: reference, ...(fortId ? { fortId } : {}) },
      payload: feedback,
    };
  }

  private configured(): void {
    const c = this.config;
    if (!c.accessCode || !c.merchantIdentifier || !c.requestPhrase || !c.responsePhrase) {
      throw new PaymentError(
        'PAYMENT_NOT_CONFIGURED',
        this.provider,
        'needs its access code, merchant identifier and both SHA phrases',
      );
    }
  }

  private async call(params: Record<string, string>, noAnswer?: PaymentErrorCode) {
    this.configured();
    const json: Record<string, string> = {
      ...params,
      access_code: this.config.accessCode,
      merchant_identifier: this.config.merchantIdentifier,
    };
    json.signature = apsSignature(json, this.config.requestPhrase, this.config.shaType);
    return callProvider(this.provider, this.config, this.hosts.api, {
      json,
      noAnswer,
      credentials: 'the access code',
      said: apsSaid,
    });
  }
}

function apsValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function apsSaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  return (
    [text(body.response_code), text(body.response_message)].filter(Boolean).join(' ') || undefined
  );
}
