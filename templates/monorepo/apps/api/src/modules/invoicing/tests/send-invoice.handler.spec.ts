import { describe, expect, it, vi } from 'vitest';
import type { HtmlToPdf } from '@rawasi/invoicing';
import { PermanentJobError, type JobContext } from '@rawasi/nest-jobs';
import type { Notifier } from '@rawasi/notify';
import type {
  IInvoicingRepository,
  InvoiceRow,
  SellerRow,
} from '../interfaces/invoicing.repository.interface';
import { SendTaxInvoiceHandler } from '../jobs/send-invoice.handler';

const ctx = { id: 'j1', name: 'send-tax-invoice', attempt: 1 } as JobContext;
const seller = { id: 's1', legalName: 'شركة رواسي', vatNumber: '300000000000003' } as SellerRow;
const issued = {
  id: 'i1',
  kind: 'invoice',
  status: 'issued',
  type: 'simplified',
  number: 'INV-2027-000001',
  buyer: { name: 'أحمد' },
  lines: [],
  net: 0,
  vatTotal: 0,
  grandTotal: 11_500,
  zatcaStatus: 'reported',
  qr: 'AQ==',
  corrects: null,
} as unknown as InvoiceRow;
const data = { sellerId: 's1', invoiceId: 'i1', email: 'a@example.com' };

function handlerWith(row: InvoiceRow, pdf: HtmlToPdf | null) {
  const repo = { find: vi.fn().mockResolvedValue(row), seller: vi.fn().mockResolvedValue(seller) };
  const notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
  return {
    handler: new SendTaxInvoiceHandler(
      repo as unknown as IInvoicingRepository,
      pdf,
      notifier as unknown as Notifier,
    ),
    notifier,
  };
}

describe('SendTaxInvoiceHandler', () => {
  it('emails the document with its PDF', async () => {
    const pdf = { render: vi.fn().mockResolvedValue(new Uint8Array([37])) };
    const { handler, notifier } = handlerWith(issued, pdf);
    await handler.handle(data, ctx);
    expect(notifier.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'invoicing.invoice',
        recipient: { email: 'a@example.com', locale: 'ar' },
        channels: ['email'],
        attachments: [
          {
            filename: 'INV-2027-000001.pdf',
            content: new Uint8Array([37]),
            contentType: 'application/pdf',
          },
        ],
        vars: expect.objectContaining({
          number: 'INV-2027-000001',
          seller: 'شركة رواسي',
        }) as unknown,
      }),
    );
  });

  it('sends it without a PDF when the API has no Chromium', async () => {
    const { handler, notifier } = handlerWith(issued, null);
    await handler.handle(data, ctx);
    const input = notifier.notify.mock.calls[0]![0] as {
      attachments?: unknown;
      vars: { attached: string };
    };
    expect(input.attachments).toBeUndefined();
    expect(input.vars.attached).toBe('');
  });

  it('waits for a standard invoice’s clearance, and never sends one ZATCA rejected', async () => {
    const waiting = { ...issued, type: 'standard', zatcaStatus: 'pending' } as InvoiceRow;
    await expect(handlerWith(waiting, null).handler.handle(data, ctx)).rejects.toThrow(/clearance/);
    const rejected = { ...issued, zatcaStatus: 'rejected' } as InvoiceRow;
    await expect(handlerWith(rejected, null).handler.handle(data, ctx)).rejects.toBeInstanceOf(
      PermanentJobError,
    );
  });
});
