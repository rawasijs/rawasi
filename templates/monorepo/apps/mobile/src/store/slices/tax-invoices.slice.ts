import type { TaxInvoiceSummary } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface TaxInvoicesFilters {
  status: '' | 'draft' | 'issued';
}

/** The tax invoices and credit notes: all, the drafts, or the issued. */
export const useTaxInvoicesStore = createPagedSlice<TaxInvoiceSummary, TaxInvoicesFilters>({
  status: '',
});
