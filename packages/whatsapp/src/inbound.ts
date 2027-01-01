import { createHmac } from 'node:crypto';
import { safeEqual } from '@rawasi/server';

/**
 * Meta's subscription check (`GET` with `hub.mode`, `hub.verify_token`, `hub.challenge`):
 * returns the challenge to echo back, or null to answer 403.
 */
export function verifySubscription(
  query: Record<string, unknown>,
  verifyToken: string,
): string | null {
  const mode = query['hub.mode'];
  const token = query['hub.verify_token'];
  const challenge = query['hub.challenge'];
  if (mode !== 'subscribe' || typeof token !== 'string' || typeof challenge !== 'string')
    return null;
  return safeEqual(token, verifyToken) ? challenge : null;
}

/**
 * `X-Hub-Signature-256: sha256=<hex>` over the raw request body with the app secret. Check it on
 * the raw bytes (enable `rawBody` in Nest), before parsing.
 */
export function verifyWebhookSignature(
  rawBody: string | Uint8Array,
  header: string | null | undefined,
  appSecret: string,
): boolean {
  // With no secret anyone could sign: nothing is Meta's until it is set.
  if (!appSecret || !header?.startsWith('sha256=')) return false;
  const expected = `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  return safeEqual(expected, header);
}

export const MESSAGE_TYPES = [
  'text',
  'image',
  'video',
  'audio',
  'document',
  'sticker',
  'location',
  'contacts',
  'button',
  'interactive',
  'reaction',
  'unsupported',
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export interface InboundMessage {
  kind: 'message';
  /** The business number that received it. */
  phoneNumberId: string;
  /** Sender's WhatsApp id (international digits). */
  from: string;
  /** Sender's profile name, when Meta sends it. */
  name?: string;
  messageId: string;
  at: Date;
  type: MessageType;
  /** The text, caption, button title, list title or location name. */
  text: string | null;
  media?: { id: string; mimeType?: string; filename?: string; sha256?: string };
  location?: { latitude: number; longitude: number; name?: string; address?: string };
  /** The id of the button or list row the customer chose (your `Choice.id`). */
  choiceId?: string;
  /** The message this one replies to or reacts to. */
  contextMessageId?: string;
  /** For a reaction: the emoji (empty when removed). */
  emoji?: string;
}

export interface InboundStatus {
  kind: 'status';
  phoneNumberId: string;
  messageId: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'deleted';
  recipient: string;
  at: Date;
  error?: { code?: number; title?: string };
}

export type InboundEvent = InboundMessage | InboundStatus;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Raw) : {});
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? (v as unknown[]).map(obj) : []);
const time = (v: unknown) => new Date(Number(v ?? 0) * 1000);

function describe(
  m: Raw,
): Omit<InboundMessage, 'kind' | 'phoneNumberId' | 'from' | 'name' | 'messageId' | 'at'> {
  const declared = (str(m.type) ?? '').toLowerCase();
  const type = (
    (MESSAGE_TYPES as readonly string[]).includes(declared) ? declared : 'unsupported'
  ) as MessageType;
  const context = str(obj(m.context).id);
  const base = context ? { contextMessageId: context } : {};
  switch (type) {
    case 'text':
      return { type, text: str(obj(m.text).body) ?? null, ...base };
    case 'image':
    case 'video':
    case 'audio':
    case 'sticker':
    case 'document': {
      const p = obj(m[type]);
      const id = str(p.id);
      return {
        type,
        text: str(p.caption) ?? (type === 'document' ? (str(p.filename) ?? null) : null),
        ...(id
          ? {
              media: {
                id,
                mimeType: str(p.mime_type),
                filename: str(p.filename),
                sha256: str(p.sha256),
              },
            }
          : {}),
        ...base,
      };
    }
    case 'location': {
      const p = obj(m.location);
      const latitude = Number(p.latitude);
      const longitude = Number(p.longitude);
      return {
        type,
        text: str(p.name) ?? str(p.address) ?? null,
        ...(Number.isFinite(latitude) && Number.isFinite(longitude)
          ? { location: { latitude, longitude, name: str(p.name), address: str(p.address) } }
          : {}),
        ...base,
      };
    }
    case 'button':
      return {
        type,
        text: str(obj(m.button).text) ?? null,
        choiceId: str(obj(m.button).payload),
        ...base,
      };
    case 'interactive': {
      const i = obj(m.interactive);
      const reply = obj(i.button_reply ?? i.list_reply);
      return { type, text: str(reply.title) ?? null, choiceId: str(reply.id), ...base };
    }
    case 'reaction': {
      const r = obj(m.reaction);
      return { type, text: null, emoji: str(r.emoji) ?? '', contextMessageId: str(r.message_id) };
    }
    case 'contacts':
      return { type, text: str(obj(obj(arr(m.contacts)[0]).name).formatted_name) ?? null, ...base };
    default:
      return { type: 'unsupported', text: `[${declared || 'unknown'}]`, ...base };
  }
}

/**
 * Every message and delivery status in a webhook body, flattened. Unknown message types come
 * out as `unsupported` with a label, so nothing is dropped silently.
 */
export function parseWebhook(body: unknown): InboundEvent[] {
  const events: InboundEvent[] = [];
  for (const entry of arr(obj(body).entry)) {
    for (const change of arr(entry.changes)) {
      const value = obj(change.value);
      const phoneNumberId = str(obj(value.metadata).phone_number_id) ?? '';
      const names = new Map(
        arr(value.contacts).map((c) => [str(c.wa_id) ?? '', str(obj(c.profile).name)]),
      );
      for (const m of arr(value.messages)) {
        const from = str(m.from) ?? '';
        const name = names.get(from);
        events.push({
          kind: 'message',
          phoneNumberId,
          from,
          ...(name ? { name } : {}),
          messageId: str(m.id) ?? '',
          at: time(m.timestamp),
          ...describe(m),
        });
      }
      for (const s of arr(value.statuses)) {
        const status = str(s.status) as InboundStatus['status'] | undefined;
        if (!status) continue;
        const err = arr(s.errors)[0];
        events.push({
          kind: 'status',
          phoneNumberId,
          messageId: str(s.id) ?? '',
          status,
          recipient: str(s.recipient_id) ?? '',
          at: time(s.timestamp),
          ...(err
            ? {
                error: {
                  code: typeof err.code === 'number' ? err.code : undefined,
                  title: str(err.title),
                },
              }
            : {}),
        });
      }
    }
  }
  return events;
}

/** Statuses only move forward; a late "delivered" never overwrites "read". */
const ORDER: Record<InboundStatus['status'], number> = {
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 4,
  deleted: 5,
};
export function isNewerStatus(
  current: InboundStatus['status'] | null | undefined,
  incoming: InboundStatus['status'],
): boolean {
  return !current || ORDER[incoming] > ORDER[current];
}
