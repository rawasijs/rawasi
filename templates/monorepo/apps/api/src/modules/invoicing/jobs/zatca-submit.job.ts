import { defineJob } from '@rawasi/nest-jobs';
import { ZATCA_SUBMIT_RETRY } from '@rawasi/zatca';

/** Ids only: the document is read inside the job. */
export interface ZatcaSubmitData {
  sellerId: string;
  invoiceId: string;
}

/**
 * Sends a signed document to ZATCA after the commit that issued it: cleared when standard,
 * reported when simplified. Twelve tries, doubling from a minute: the 24 hours a simplified
 * document has to be reported in.
 */
export const ZATCA_SUBMIT = defineJob<ZatcaSubmitData>('zatca-submit', ZATCA_SUBMIT_RETRY);
