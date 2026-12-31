import type { PaymentLink } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface PaymentLinksFilters {
  search: string;
  status: '' | 'pending' | 'paid';
}

/** What customers were asked for: all, what waits, or what was paid. */
export const usePaymentLinksStore = createPagedSlice<PaymentLink, PaymentLinksFilters>({
  search: '',
  status: '',
});
