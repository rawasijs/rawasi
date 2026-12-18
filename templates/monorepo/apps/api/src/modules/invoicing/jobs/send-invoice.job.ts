import { defineJob } from '@rawasi/nest-jobs';

/** Ids and the address only: the document is read inside the job. */
export interface SendTaxInvoiceData {
  sellerId: string;
  invoiceId: string;
  email: string;
}

/**
 * Emails an issued invoice or credit note, its PDF attached (when the API has Chromium). A
 * standard invoice waits for ZATCA's clearance first: it is handed over only once cleared.
 */
export const SEND_TAX_INVOICE = defineJob<SendTaxInvoiceData>('send-tax-invoice', {
  attempts: 12,
  backoffMs: 60_000,
});
