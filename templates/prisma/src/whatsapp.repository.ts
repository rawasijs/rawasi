import { Prisma } from '@prisma/client';
import type { ConversationSummary, StoredMessage, WhatsAppStore } from '@rawasi/nest-whatsapp';
import { isNewerStatus, type InboundMessage, type InboundStatus } from '@rawasi/whatsapp';
import type { Db } from './db';

/** Implements the WhatsApp module's store (`@rawasi/nest-whatsapp`). */
export class PrismaWhatsAppMessages implements WhatsAppStore {
  constructor(private readonly db: Db) {}

  /** Saves an inbound message once; Meta redelivers webhooks, so a repeat returns false. */
  async saveInbound(m: InboundMessage): Promise<boolean> {
    const res = await this.db.whatsAppMessage.createMany({
      data: [
        {
          phoneNumberId: m.phoneNumberId,
          waMessageId: m.messageId,
          direction: 'in',
          contact: m.from,
          contactName: m.name ?? null,
          type: m.type,
          text: m.text,
          media: m.media ?? undefined,
          at: m.at,
        },
      ],
      skipDuplicates: true,
    });
    return res.count === 1;
  }

  async saveOutbound(input: {
    phoneNumberId: string;
    waMessageId: string;
    to: string;
    type: string;
    text?: string | null;
    at: Date;
  }): Promise<void> {
    await this.db.whatsAppMessage.create({
      data: {
        phoneNumberId: input.phoneNumberId,
        waMessageId: input.waMessageId,
        direction: 'out',
        contact: input.to.replace(/^\+/, ''),
        type: input.type,
        text: input.text ?? null,
        status: 'sent',
        at: input.at,
      },
    });
  }

  /** Applies a delivery status only if it moves forward (a late "delivered" never replaces "read"). */
  async applyStatus(s: InboundStatus): Promise<boolean> {
    const row = await this.db.whatsAppMessage.findUnique({
      where: { waMessageId: s.messageId },
      select: { status: true },
    });
    if (!row || !isNewerStatus(row.status as InboundStatus['status'] | null, s.status))
      return false;
    const res = await this.db.whatsAppMessage.updateMany({
      where: { waMessageId: s.messageId, status: row.status },
      data: {
        status: s.status,
        error: s.error ?? undefined,
      },
    });
    return res.count === 1;
  }

  /** When the customer last wrote (for the 24-hour window), to `phoneNumberId` when given. */
  async lastInboundAt(contact: string, phoneNumberId?: string): Promise<Date | null> {
    const row = await this.db.whatsAppMessage.findFirst({
      where: { contact, direction: 'in', ...(phoneNumberId ? { phoneNumberId } : {}) },
      orderBy: { at: 'desc' },
      select: { at: true },
    });
    return row?.at ?? null;
  }

  /** One conversation, newest first; with `phoneNumberId`, with that business number only. */
  async thread(
    contact: string,
    q: { page: number; limit: number; phoneNumberId?: string },
  ): Promise<{ data: StoredMessage[]; total: number }> {
    const where = { contact, ...(q.phoneNumberId ? { phoneNumberId: q.phoneNumberId } : {}) };
    const [rows, total] = await Promise.all([
      this.db.whatsAppMessage.findMany({
        where,
        orderBy: [{ at: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.db.whatsAppMessage.count({ where }),
    ]);
    return { data: rows.map((r) => ({ ...r, direction: r.direction as 'in' | 'out' })), total };
  }

  /**
   * The inbox: one row per contact, newest conversation first, with what is still unanswered; with
   * `phoneNumberId`, that business number's conversations only.
   */
  async conversations(q: {
    page: number;
    limit: number;
    search?: string;
    phoneNumberId?: string;
  }): Promise<{ data: ConversationSummary[]; total: number }> {
    const msgs = q.phoneNumberId
      ? Prisma.sql`(SELECT * FROM whatsapp_messages WHERE phone_number_id = ${q.phoneNumberId})`
      : Prisma.sql`whatsapp_messages`;
    const like = q.search ? escapeLike(q.search) : null;
    const filter = like
      ? Prisma.sql`WHERE l.contact LIKE ${`${like.replace(/^\+/, '')}%`} OR n.contact_name ILIKE ${`%${like}%`}`
      : Prisma.empty;
    const base = Prisma.sql`
      WITH last AS (
        SELECT DISTINCT ON (contact) contact, at, text, direction FROM ${msgs} w ORDER BY contact, at DESC, id DESC
      ), n AS (SELECT contact, max(contact_name) AS contact_name FROM ${msgs} w GROUP BY contact),
      lo AS (SELECT contact, max(at) AS at FROM ${msgs} w WHERE direction = 'out' GROUP BY contact)
      SELECT l.contact, n.contact_name, l.at AS last_message_at, l.text AS last_text, l.direction AS last_direction,
        (SELECT count(*)::int FROM ${msgs} m WHERE m.contact = l.contact AND m.direction = 'in' AND (lo.at IS NULL OR m.at > lo.at)) AS unanswered
      FROM last l JOIN n USING (contact) LEFT JOIN lo USING (contact) ${filter}`;
    const [rows, count] = await Promise.all([
      this.db.$queryRaw<InboxRow[]>(
        Prisma.sql`${base} ORDER BY l.at DESC, l.contact LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
      ),
      this.db.$queryRaw<{ n: number }[]>(Prisma.sql`SELECT count(*)::int AS n FROM (${base}) x`),
    ]);
    return {
      data: rows.map((r) => ({
        contact: r.contact,
        contactName: r.contact_name,
        lastMessageAt: r.last_message_at,
        lastText: r.last_text,
        lastDirection: r.last_direction,
        unanswered: r.unanswered,
      })),
      total: count[0]?.n ?? 0,
    };
  }
}

type InboxRow = {
  contact: string;
  contact_name: string | null;
  last_message_at: Date;
  last_text: string | null;
  last_direction: 'in' | 'out';
  unanswered: number;
};

/** A search term used inside LIKE: its own % and _ match themselves. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}
