import type { StoredInvoice, SubscriptionsService } from '@rawasi/nest-subscriptions';
import type { Notifier } from '@rawasi/notify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../../../config/env';
import type { IUsersService } from '../../users/interfaces/users.service.interface';
import type { BillingRepository } from '../billing.repository';
import { RunRenewalsHandler } from '../jobs/run-renewals.handler';
import { RUN_RENEWALS } from '../jobs/run-renewals.job';
import { SendInvoiceDueHandler } from '../jobs/send-invoice-due.handler';
import { SEND_INVOICE_DUE } from '../jobs/send-invoice-due.job';

const env = loadEnv({
  DATABASE_URL: 'postgresql://app:app@localhost:5432/app',
  JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
  APP_NAME: 'Acme',
  APP_URL: 'https://app.example.com',
});
const ctx = (name: string) => ({ id: '1', name, attempt: 1, requestId: 'r' });

describe('RunRenewalsHandler', () => {
  it('runs the day’s renewals and retries once a day, tried once', async () => {
    const run = { renewed: 2, paid: 1, failed: 1, ended: 0 };
    const subscriptions = { runDue: vi.fn().mockResolvedValue(run) };
    const handler = new RunRenewalsHandler(subscriptions as unknown as SubscriptionsService);
    await handler.handle({}, ctx('run-renewals'));
    expect(subscriptions.runDue).toHaveBeenCalledWith();
    expect(RUN_RENEWALS).toMatchObject({ name: 'run-renewals', attempts: 1 });
  });
});

describe('SendInvoiceDueHandler', () => {
  const invoice = { id: 'i1', subscriberId: 'u1', total: 14_900, status: 'open' } as StoredInvoice;
  const person = { id: 'u1', email: 'sara@example.com', name: 'Sara', locale: 'en' };
  let billing: { findInvoice: ReturnType<typeof vi.fn> };
  let users: { get: ReturnType<typeof vi.fn> };
  let notifier: { notify: ReturnType<typeof vi.fn> };
  let handler: SendInvoiceDueHandler;

  beforeEach(() => {
    billing = { findInvoice: vi.fn().mockResolvedValue(invoice) };
    users = { get: vi.fn().mockResolvedValue(person) };
    notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
    handler = new SendInvoiceDueHandler(
      billing as unknown as BillingRepository,
      users as unknown as IUsersService,
      notifier as unknown as Notifier,
      env,
    );
  });

  it('emails the amount and the subscription page, in the person’s language', async () => {
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    expect(notifier.notify).toHaveBeenCalledWith({
      templateKey: 'billing.invoice-due',
      recipient: { userId: 'u1', locale: 'en', email: 'sara@example.com' },
      vars: {
        app: 'Acme',
        amount: expect.stringContaining('149.00') as unknown,
        link: 'https://app.example.com/subscription',
      },
      channels: ['email'],
    });
    expect(SEND_INVOICE_DUE.name).toBe('send-invoice-due');
  });

  it('sends nothing once it is paid, or when the person is gone', async () => {
    billing.findInvoice.mockResolvedValueOnce({ ...invoice, status: 'paid' });
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    billing.findInvoice.mockResolvedValueOnce(null);
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    users.get.mockRejectedValueOnce(new Error('not found'));
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('logs an email that did not go out', async () => {
    notifier.notify.mockResolvedValueOnce([{ status: 'failed', reason: 'bounced' }]);
    await expect(handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'))).resolves.toBe(
      undefined,
    );
  });
});
