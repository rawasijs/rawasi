import type { Prisma } from '../../../generated/prisma';

export const WHATSAPP_REPOSITORY = Symbol('WHATSAPP_REPOSITORY');

export interface WhatsAppNumberRow {
  organizationId: string;
  phoneNumberId: string;
  displayPhone: string;
  verifiedName: string | null;
  /** Sealed. */
  accessToken: string;
  connectedAt: Date;
}

export interface ConversationRow {
  contact: string;
  contactName: string | null;
  lastMessageAt: Date;
  lastText: string | null;
  lastDirection: 'in' | 'out';
  /** Messages from the customer since the organization last wrote. */
  unanswered: number;
  /** When the customer last wrote (the 24 hours), or null. */
  lastInboundAt: Date | null;
}

export interface MessageRow {
  id: string;
  waMessageId: string;
  direction: 'in' | 'out';
  type: string;
  text: string | null;
  status: string | null;
  error: Prisma.JsonValue;
  at: Date;
  sentBy: { id: string; name: string } | null;
}

/** All of WhatsApp's tables: each organization's number, and its messages. */
export interface IWhatsAppRepository {
  numberOf(organizationId: string): Promise<WhatsAppNumberRow | null>;
  numberByPhone(phoneNumberId: string): Promise<WhatsAppNumberRow | null>;
  /** Connects (or replaces) the organization's number; a number another one has is refused (unique). */
  saveNumber(row: WhatsAppNumberRow): Promise<void>;
  removeNumber(organizationId: string): Promise<boolean>;
  conversations(
    organizationId: string,
    q: { search?: string; skip: number; take: number },
  ): Promise<{ rows: ConversationRow[]; total: number }>;
  conversation(organizationId: string, contact: string): Promise<ConversationRow | null>;
  thread(
    organizationId: string,
    contact: string,
    q: { skip: number; take: number },
  ): Promise<{ rows: MessageRow[]; total: number }>;
  /** Who sent a message the organization's number just sent. */
  markSentBy(organizationId: string, waMessageId: string, userId: string): Promise<void>;
}
