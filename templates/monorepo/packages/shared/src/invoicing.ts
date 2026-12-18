import type { TaxInvoiceSummary } from '@starter/api-types';
import type { Tone } from './status';

/** A tax invoice's chip: issued (brand), still a draft (stone). */
export const invoiceStatusTone = (status: string): Tone =>
  status === 'issued' ? 'brand' : 'stone';

/** Where it is with ZATCA: waiting (amber), accepted (brand), refused (danger), never sent (plain). */
export const zatcaTone: Record<TaxInvoiceSummary['zatcaStatus'], Tone> = {
  off: 'plain',
  pending: 'amber',
  cleared: 'brand',
  reported: 'brand',
  rejected: 'danger',
};
