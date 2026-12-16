import { defineJob } from '@rawasi/nest-jobs';

/** Ids only: the invoice and its subscriber are read inside the job. */
export interface SendInvoiceDueData {
  invoiceId: string;
}

/** Emails the subscriber that an invoice waits for payment (no kept card, or its charge failed). */
export const SEND_INVOICE_DUE = defineJob<SendInvoiceDueData>('send-invoice-due');
