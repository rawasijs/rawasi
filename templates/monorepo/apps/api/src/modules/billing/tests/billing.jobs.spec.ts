import type { StoredInvoice, SubscriptionsService } from '@rawasi/nest-subscriptions';
import type { Notifier } from '@rawasi/notify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../../../config/env';
import type { IOrganizationsService } from '../../organizations/interfaces/organizations.service.interface';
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
  const invoice = { id: 'i1', subscriberId: 'o1', total: 14_900, status: 'open' } as StoredInvoice;
  const organization = { id: 'o1', name: 'Acme Co' };
  const owners = [
    { id: 'u1', name: 'Sara', email: 'sara@example.com', mobile: null, locale: 'en' },
    { id: 'u2', name: 'Noura', email: 'noura@example.com', mobile: null, locale: 'ar' },
  ];
  let billing: { findInvoice: ReturnType<typeof vi.fn> };
  let organizations: { get: ReturnType<typeof vi.fn>; owners: ReturnType<typeof vi.fn> };
  let notifier: { notify: ReturnType<typeof vi.fn> };
  let handler: SendInvoiceDueHandler;

  beforeEach(() => {
    billing = { findInvoice: vi.fn().mockResolvedValue(invoice) };
    organizations = {
      get: vi.fn().mockResolvedValue(organization),
      owners: vi.fn().mockResolvedValue(owners),
    };
    notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
    handler = new SendInvoiceDueHandler(
      billing as unknown as BillingRepository,
      organizations as unknown as IOrganizationsService,
      notifier as unknown as Notifier,
      env,
    );
  });

  it('emails each owner the amount and the subscription page, in their language', async () => {
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    expect(organizations.owners).toHaveBeenCalledWith('o1');
    expect(notifier.notify).toHaveBeenCalledTimes(2);
    expect(notifier.notify).toHaveBeenCalledWith({
      templateKey: 'billing.invoice-due',
      recipient: {
        locale: 'en',
        email: 'sara@example.com',
        // rawasi:feature notifications
        userId: 'u1',
        // rawasi:end notifications
      },
      vars: {
        app: 'Acme',
        organization: 'Acme Co',
        amount: expect.stringContaining('149.00') as unknown,
        link: 'https://app.example.com/subscription',
      },
      channels: [
        'email',
        // rawasi:feature notifications
        'in_app',
        // rawasi:end notifications
      ],
      subject: { type: 'billing-invoice', id: 'i1' },
    });
    expect(notifier.notify.mock.calls[1]![0]).toMatchObject({
      recipient: { locale: 'ar', email: 'noura@example.com' },
    });
    expect(SEND_INVOICE_DUE.name).toBe('send-invoice-due');
  });

  it('sends nothing once it is paid, or when the organization is gone', async () => {
    billing.findInvoice.mockResolvedValueOnce({ ...invoice, status: 'paid' });
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    billing.findInvoice.mockResolvedValueOnce(null);
    await handler.handle({ invoiceId: 'i1' }, ctx('send-invoice-due'));
    organizations.get.mockRejectedValueOnce(new Error('not found'));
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
