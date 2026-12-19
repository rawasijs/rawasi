import type { InboundMessage, InboundStatus, WhatsAppConfig } from '@rawasi/whatsapp';

/** One business number's credentials (a project may have several). */
export type WhatsAppAccount = Omit<WhatsAppConfig, 'fetch' | 'timeoutMs'>;

export interface StoredMessage {
  id: string;
  waMessageId: string;
  direction: 'in' | 'out';
  contact: string;
  contactName: string | null;
  /** A `MessageType` from `@rawasi/whatsapp` (`text`, `image`, …), or what a newer API sent. */
  type: string;
  text: string | null;
  media: unknown;
  status: string | null;
  at: Date;
}

export interface ConversationSummary {
  contact: string;
  contactName: string | null;
  lastMessageAt: Date;
  lastText: string | null;
  lastDirection: 'in' | 'out';
  /** Inbound messages since our last outbound one. */
  unanswered: number;
}

/** Persistence: the Prisma and TypeORM templates implement it. */
export interface WhatsAppStore {
  /** False when Meta redelivered a message already stored. */
  saveInbound(m: InboundMessage): Promise<boolean>;
  saveOutbound(m: {
    phoneNumberId: string;
    waMessageId: string;
    to: string;
    type: string;
    text?: string | null;
    at: Date;
  }): Promise<void>;
  /** False when the status does not move forward. */
  applyStatus(s: InboundStatus): Promise<boolean>;
  /**
   * When the customer last wrote, for the 24 hours. With several business numbers, to that
   * number only (the same customer may write to two of them).
   */
  lastInboundAt(contact: string, phoneNumberId?: string): Promise<Date | null>;
  /** The inbox; with `phoneNumberId`, that business number's conversations only. */
  conversations(q: {
    page: number;
    limit: number;
    search?: string;
    phoneNumberId?: string;
  }): Promise<{ data: ConversationSummary[]; total: number }>;
  /** One conversation; with `phoneNumberId`, the messages with that business number only. */
  thread(
    contact: string,
    q: { page: number; limit: number; phoneNumberId?: string },
  ): Promise<{ data: StoredMessage[]; total: number }>;
}

/** What the project does with what arrives; errors are logged and never fail the webhook. */
export interface MessageContext {
  account: WhatsAppAccount;
  /** Replies in the same conversation (free text works: the customer just wrote). */
  reply(text: string): Promise<void>;
}

export interface WhatsAppModuleOptions {
  store: WhatsAppStore;
  /** The Meta app's secret: every webhook is checked against it. */
  appSecret: string;
  /** The token you typed in Meta's webhook settings. */
  verifyToken: string;
  /** Credentials for a business number, or null when it is not ours. */
  account: (phoneNumberId: string) => Promise<WhatsAppAccount | null> | WhatsAppAccount | null;
  /**
   * The number to send from when a send names none. Leave it out when every send names its own
   * (`from`), as a project with a number per organization does.
   */
  defaultPhoneNumberId?: string;
  onMessage?: (message: InboundMessage, ctx: MessageContext) => Promise<void> | void;
  onStatus?: (status: InboundStatus) => Promise<void> | void;
  /** Mark each new inbound message as read (blue ticks). Default false. */
  markRead?: boolean;
  fetch?: typeof fetch;
}

export const WHATSAPP_OPTIONS = Symbol('WHATSAPP_OPTIONS');

/** Error codes this module answers with; add them to the project's ERROR_CODES and locale files. */
export const WHATSAPP_ERROR_CODES = {
  /** More than 24 hours since the customer wrote: send a template instead. */
  WHATSAPP_WINDOW_CLOSED: 'WHATSAPP_WINDOW_CLOSED',
  /** Meta refused the message (`meta.code` is Meta's code). */
  WHATSAPP_SEND_FAILED: 'WHATSAPP_SEND_FAILED',
} as const;
