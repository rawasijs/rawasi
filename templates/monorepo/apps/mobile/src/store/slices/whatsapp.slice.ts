import type { WhatsAppConversation } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface ConversationsFilters {
  search: string;
}

/** The organization's WhatsApp conversations, the last to speak first. */
export const useConversationsStore = createPagedSlice<WhatsAppConversation, ConversationsFilters>({
  search: '',
});
