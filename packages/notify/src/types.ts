export const CHANNELS = ['email', 'sms', 'whatsapp', 'push', 'in_app'] as const;
export type Channel = (typeof CHANNELS)[number];

export interface SendReceipt {
  /** The provider's id for the message, when it gives one. */
  providerMessageId?: string | null;
}

/** A file sent with an email (a PDF invoice). */
export interface EmailAttachment {
  filename: string;
  content: Uint8Array;
  contentType: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}
export interface EmailSender {
  readonly provider: string;
  send(message: EmailMessage): Promise<SendReceipt>;
}

export interface SmsMessage {
  /** E.164, `+966551234567`. */
  to: string;
  body: string;
}
export interface SmsSender {
  readonly provider: string;
  send(message: SmsMessage): Promise<SendReceipt>;
}

/** WhatsApp business messages outside a conversation must be approved templates. */
export interface WhatsAppTemplateMessage {
  to: string;
  template: string;
  /** The template's language code as approved (`ar`, `en_US`). */
  language: string;
  /** Body parameters, in order ({{1}}, {{2}} …). */
  params: string[];
}
export interface WhatsAppSender {
  readonly provider: string;
  send(message: WhatsAppTemplateMessage): Promise<SendReceipt>;
}

export interface PushMessage {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}
export interface PushSender {
  readonly provider: string;
  send(message: PushMessage): Promise<SendReceipt>;
}

export interface InAppMessage {
  userId: string;
  templateKey: string;
  title: string;
  body: string;
  link?: string;
  data?: Record<string, unknown>;
}
/** Saves the notification for the bell and pushes it over the app's socket, if it has one. */
export interface InAppStore {
  create(message: InAppMessage): Promise<SendReceipt>;
}

/**
 * A provider refused or failed. The message never includes the body (a sign-in code is a
 * credential) or the provider's credentials. `retriable` tells a queue whether to try again.
 */
export class NotifyError extends Error {
  constructor(
    readonly provider: string,
    readonly reason: string,
    readonly retriable: boolean,
  ) {
    super(`${provider}: ${reason}`);
    this.name = 'NotifyError';
  }
}
