import { Inject, Injectable, Logger } from '@nestjs/common';
import type { HtmlToPdf } from '@rawasi/invoicing';
import { HandlesJob, PermanentJobError, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { formatMoney } from '@rawasi/shared';
import { TEMPLATES } from '../../../notify/templates';
import {
  INVOICING_REPOSITORY,
  type IInvoicingRepository,
} from '../interfaces/invoicing.repository.interface';
import { INVOICE_PDF, invoicePdf } from '../invoice-pdf';
import { SEND_TAX_INVOICE, type SendTaxInvoiceData } from './send-invoice.job';

const DOCUMENTS = {
  invoice: { ar: 'فاتورة ضريبية', en: 'Tax invoice' },
  'credit-note': { ar: 'إشعار دائن', en: 'Credit note' },
} as const;

/**
 * Emails an issued document to the buyer, with its PDF. A standard invoice waiting for ZATCA is
 * tried again later (it is handed over only once cleared); one ZATCA rejected is never sent.
 */
@Injectable()
@HandlesJob(SEND_TAX_INVOICE)
export class SendTaxInvoiceHandler implements JobHandler<SendTaxInvoiceData> {
  private readonly logger = new Logger(SendTaxInvoiceHandler.name);

  constructor(
    @Inject(INVOICING_REPOSITORY) private readonly repo: IInvoicingRepository,
    @Inject(INVOICE_PDF) private readonly pdf: HtmlToPdf | null,
    private readonly notifier: Notifier,
  ) {}

  async handle({ sellerId, invoiceId, email }: SendTaxInvoiceData, ctx: JobContext): Promise<void> {
    const row = await this.repo.find(sellerId, invoiceId);
    const seller = await this.repo.seller(sellerId);
    if (row?.status !== 'issued' || !seller) return;
    if (row.type === 'standard' && row.zatcaStatus === 'pending')
      throw new Error(`${row.number ?? row.id} waits for ZATCA's clearance`);
    if (row.zatcaStatus === 'rejected')
      throw new PermanentJobError(`${row.number ?? row.id} was rejected by ZATCA: not sent`);

    const attachment = this.pdf
      ? {
          filename: `${row.number ?? row.id}.pdf`,
          content: await invoicePdf(row, seller, this.pdf),
          contentType: 'application/pdf',
        }
      : null;
    const document = DOCUMENTS[row.kind as keyof typeof DOCUMENTS] ?? DOCUMENTS.invoice;
    const [sent] = await this.notifier.notify({
      templateKey: TEMPLATES.taxInvoice.key,
      recipient: { email, locale: 'ar' },
      vars: {
        document: document.ar,
        documentEn: document.en,
        number: row.number ?? '',
        seller: seller.legalName,
        amount: formatMoney(row.grandTotal, 'ar'),
        attached: attachment ? '\n\nتجدها مرفقة بهذه الرسالة (PDF).' : '',
        attachedEn: attachment ? '\n\nIt is attached to this email (PDF).' : '',
      },
      channels: ['email'],
      subject: { type: 'invoicing-invoices', id: row.id },
      ...(attachment ? { attachments: [attachment] } : {}),
    });
    if (sent?.status !== 'sent') {
      this.logger.warn(`${ctx.name} #${ctx.id}: not sent (${sent?.reason ?? '-'})`);
      if (sent?.retriable) throw new Error(`The email was not sent: ${sent.reason ?? ''}`);
    }
  }
}
