import { describe, expect, it, vi } from 'vitest';
import type { JobContext } from '@rawasi/nest-jobs';
import type { Notifier } from '@rawasi/notify';
import { FatooraError } from '@rawasi/zatca';
import type { Env } from '../../../config/env';
import type {
  IInvoicingRepository,
  InvoiceRow,
} from '../interfaces/invoicing.repository.interface';
import { ZatcaSubmitHandler } from '../jobs/zatca-submit.handler';
import type { ZatcaUnits } from '../zatca';

const NOW = new Date('2027-01-01T09:00:00Z');
const ctx = { id: 'j1', name: 'zatca-submit', attempt: 1 } as JobContext;
const pending = {
  id: 'i1',
  number: 'INV-2027-000001',
  type: 'standard',
  zatcaStatus: 'pending',
  zatcaXml: '<Invoice/>',
  zatcaHash: 'hash',
  zatcaUuid: '00000000-0000-4000-8000-000000000001',
  qr: 'mine',
} as InvoiceRow;
const result = (over = {}) => ({
  httpStatus: 200,
  status: 'CLEARED',
  warnings: [{ type: 'WARNING', code: 'W1', category: 'x', message: 'careful', status: 'WARNING' }],
  errors: [],
  clearedInvoice: null,
  raw: {},
  ...over,
});

function handlerWith(row: InvoiceRow | null, submit: ReturnType<typeof vi.fn>) {
  const repo = {
    find: vi.fn().mockResolvedValue(row),
    update: vi.fn(),
    person: vi.fn().mockResolvedValue({ id: 'u1', email: 'sara@example.com', locale: 'ar' }),
  };
  const notifier = { notify: vi.fn().mockResolvedValue([]) };
  const handler = new ZatcaSubmitHandler(
    repo as unknown as IInvoicingRepository,
    (() => ({ submit })) as unknown as ZatcaUnits,
    () => NOW,
    notifier as unknown as Notifier,
    { APP_NAME: 'App', APP_URL: 'https://app.example.com' } as Env,
  );
  return { handler, repo, notifier };
}

describe('ZatcaSubmitHandler', () => {
  it('keeps ZATCA’s own XML and QR of a cleared document, and its warnings', async () => {
    const submit = vi.fn().mockResolvedValue({
      status: 'CLEARED',
      clearedXml: '<Cleared/>',
      qr: 'zatca',
      result: result(),
    });
    const { handler, repo } = handlerWith(pending, submit);
    await handler.handle({ sellerId: 's1', invoiceId: 'i1' }, ctx);
    expect(submit).toHaveBeenCalledWith({
      type: 'STANDARD',
      submission: {
        invoiceHash: 'hash',
        uuid: pending.zatcaUuid,
        invoice: Buffer.from('<Invoice/>').toString('base64'),
      },
    });
    expect(repo.update).toHaveBeenCalledWith('s1', 'i1', {
      zatcaStatus: 'cleared',
      zatcaErrors: { errors: [], warnings: [{ code: 'W1', message: 'careful' }] },
      zatcaSentAt: NOW,
      zatcaXml: '<Cleared/>',
      qr: 'zatca',
    });
  });

  it('keeps a refusal with its errors, and tells the person who issued it', async () => {
    const errors = [{ type: 'ERROR', code: 'E1', category: 'x', message: 'bad', status: 'ERROR' }];
    const submit = vi.fn().mockResolvedValue({
      status: 'REJECTED',
      result: result({ status: 'NOT_CLEARED', httpStatus: 400, errors, warnings: [] }),
    });
    const { handler, repo, notifier } = handlerWith({ ...pending, issuedById: 'u1' }, submit);
    await handler.handle({ sellerId: 's1', invoiceId: 'i1' }, ctx);
    expect(repo.update).toHaveBeenCalledWith('s1', 'i1', {
      zatcaStatus: 'rejected',
      zatcaErrors: { errors: [{ code: 'E1', message: 'bad' }], warnings: [] },
      zatcaSentAt: NOW,
    });
    expect(notifier.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'invoicing.zatca-rejected',
        recipient: { userId: 'u1', email: 'sara@example.com', locale: 'ar' },
        vars: expect.objectContaining({ number: 'INV-2027-000001', reason: 'bad' }) as unknown,
      }),
    );
  });

  it('throws when ZATCA does not answer, so the queue tries again', async () => {
    const submit = vi.fn().mockRejectedValue(new FatooraError(0, 'timeout', null));
    const { handler, repo } = handlerWith(pending, submit);
    await expect(handler.handle({ sellerId: 's1', invoiceId: 'i1' }, ctx)).rejects.toThrow(
      FatooraError,
    );
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('does nothing for a document that is not waiting', async () => {
    const submit = vi.fn();
    await handlerWith({ ...pending, zatcaStatus: 'reported' }, submit).handler.handle(
      { sellerId: 's1', invoiceId: 'i1' },
      ctx,
    );
    await handlerWith(null, submit).handler.handle({ sellerId: 's1', invoiceId: 'i1' }, ctx);
    expect(submit).not.toHaveBeenCalled();
  });
});
