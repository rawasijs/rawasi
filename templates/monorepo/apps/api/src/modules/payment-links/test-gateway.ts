import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  CreatePaymentInput,
  PaymentEvent,
  PaymentProvider,
  PaymentSession,
  RefundInput,
  RefundResult,
  WebhookHeaders,
} from '@rawasi/payments';
import { ENV, type Env } from '../../config/env';
import { TEST_PROVIDER } from './common/providers';
import { apiUrl } from './urls';

interface TestPayment {
  amount: number;
  returnUrl: string;
  outcome: 'pending' | 'succeeded' | 'failed';
}

/**
 * A pretend gateway: its page is the API's own, with a button to pay and one to decline. It takes
 * no money, remembers its payments only while the process runs, and is never offered in production.
 */
@Injectable()
export class TestGateway implements PaymentProvider {
  readonly provider = TEST_PROVIDER;
  private readonly payments = new Map<string, TestPayment>();

  constructor(@Inject(ENV) private readonly env: Env) {}

  get offered(): boolean {
    return this.env.NODE_ENV !== 'production';
  }

  createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    const id = `test_${randomBytes(9).toString('hex')}`;
    this.payments.set(id, {
      ...{ amount: input.amount, returnUrl: input.returnUrl ?? '', outcome: 'pending' },
    });
    return Promise.resolve({
      ...{ id, reference: { id } },
      redirectUrl: apiUrl(this.env, `payment-links/test-gateway/${id}`),
    });
  }

  lookup(paymentId: string): Promise<PaymentEvent> {
    const payment = this.payments.get(paymentId);
    // One it does not remember (the process started again) was never paid.
    const outcome = payment?.outcome ?? 'failed';
    return Promise.resolve({
      ...{ eventId: `${paymentId}:${outcome}`, eventType: 'test.payment', paymentId, outcome },
      ...(payment ? { amount: payment.amount, currency: 'SAR' } : {}),
      ...{ reference: { id: paymentId }, payload: {} },
    });
  }

  refund(input: RefundInput): Promise<RefundResult> {
    return Promise.resolve({ id: `test_rf_${input.refundReference}`, status: 'succeeded' });
  }

  verifyWebhook(_body: Buffer | string, _headers: WebhookHeaders): Promise<null> {
    return Promise.resolve(null);
  }

  find(id: string): Readonly<TestPayment> | undefined {
    return this.offered ? this.payments.get(id) : undefined;
  }

  /** The payer's choice on its page: where they go back to; null when it does not know it. */
  decide(id: string, outcome: 'succeeded' | 'failed'): string | null {
    const payment = this.payments.get(id);
    if (!payment || !this.offered) return null;
    if (payment.outcome === 'pending') payment.outcome = outcome;
    return payment.returnUrl;
  }
}
