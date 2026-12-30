import type { Localized } from '@rawasi/shared';
import { recordOf } from '../cms/common/content';

/** The chat as the team set it. */
export interface ChatSettings {
  enabled: boolean;
  name: Localized;
  greeting: Localized;
  /** Questions offered before the first is asked, by language. */
  suggestions: { ar: string[]; en: string[] };
  /** What the team tells it: its tone, what to stress, what to stay away from. */
  instructions: string;
  /** When it sends a visitor to a person. */
  handover: string;
  /** After how many questions it offers to be called back; 0: only when a person is needed. */
  askAfter: number;
  /** What is read once a name and a mobile are left. */
  thanks: Localized;
  offerWhatsapp: boolean;
  questionsPerChat: number;
  /** One visitor's, a day. */
  questionsPerVisitor: number;
  /** All the visitors' together, a day. */
  questionsPerDay: number;
}

/** Off until someone turns it on. */
export const DEFAULT_CHAT: ChatSettings = {
  enabled: false,
  name: { ar: 'المساعد', en: 'Assistant' },
  greeting: {
    ar: 'أهلًا بك! اسألني عما نقدمه وأجيبك مما في الموقع.',
    en: 'Welcome! Ask me about what we offer, and I will answer from this site.',
  },
  suggestions: {
    ar: ['ماذا تقدمون؟', 'كيف أتواصل معكم؟'],
    en: ['What do you offer?', 'How can I reach you?'],
  },
  instructions: '',
  handover: 'إذا طلب التحدث مع شخص، أو سأل عن سعر أو عرض يخصه، أو لم يكن الجواب في الموقع.',
  askAfter: 3,
  thanks: {
    ar: 'وصلنا طلبك، ويتصل بك أحد فريقنا قريبًا.',
    en: 'We have your request. One of our team will call you soon.',
  },
  offerWhatsapp: true,
  questionsPerChat: 20,
  questionsPerVisitor: 40,
  questionsPerDay: 500,
};

/** The settings as stored, one made since they were saved at its default. */
export const readChatSettings = (stored: unknown): ChatSettings => ({
  ...DEFAULT_CHAT,
  ...(recordOf(stored) as Partial<ChatSettings>),
});
