import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../database/prisma.service';
import type {
  ConversationRow,
  IWhatsAppRepository,
  MessageRow,
  WhatsAppNumberRow,
} from './interfaces/whatsapp.repository.interface';

type InboxRow = {
  contact: string;
  contact_name: string | null;
  last_message_at: Date;
  last_text: string | null;
  last_direction: 'in' | 'out';
  unanswered: number;
  last_inbound_at: Date | null;
};

/** A search term used inside LIKE: its own % and _ match themselves. */
const escapeLike = (term: string) => term.replace(/[\\%_]/g, (c) => `\\${c}`);

const toConversation = (r: InboxRow): ConversationRow => ({
  contact: r.contact,
  contactName: r.contact_name,
  lastMessageAt: r.last_message_at,
  lastText: r.last_text,
  lastDirection: r.last_direction,
  unanswered: r.unanswered,
  lastInboundAt: r.last_inbound_at,
});

@Injectable()
export class WhatsAppRepository implements IWhatsAppRepository {
  constructor(private readonly prisma: PrismaService) {}

  numberOf(organizationId: string): Promise<WhatsAppNumberRow | null> {
    return this.prisma.whatsAppNumber.findUnique({ where: { organizationId } });
  }

  numberByPhone(phoneNumberId: string): Promise<WhatsAppNumberRow | null> {
    return this.prisma.whatsAppNumber.findUnique({ where: { phoneNumberId } });
  }

  async saveNumber(row: WhatsAppNumberRow): Promise<void> {
    const { organizationId, ...data } = row;
    await this.prisma.whatsAppNumber.upsert({
      where: { organizationId },
      create: row,
      update: data,
    });
  }

  async removeNumber(organizationId: string): Promise<boolean> {
    return (await this.prisma.whatsAppNumber.deleteMany({ where: { organizationId } })).count > 0;
  }

  /** One organization's messages, summed up per customer (the last one, what is unanswered). */
  private inbox(organizationId: string, where: Prisma.Sql) {
    return Prisma.sql`
      WITH m AS (SELECT * FROM whatsapp_messages WHERE organization_id = ${organizationId}::uuid),
      last AS (SELECT DISTINCT ON (contact) contact, at, text, direction FROM m ORDER BY contact, at DESC, id DESC),
      n AS (SELECT contact, max(contact_name) AS contact_name, max(at) FILTER (WHERE direction = 'in') AS last_inbound_at,
              max(at) FILTER (WHERE direction = 'out') AS last_outbound_at FROM m GROUP BY contact)
      SELECT l.contact, n.contact_name, l.at AS last_message_at, l.text AS last_text,
        l.direction AS last_direction, n.last_inbound_at,
        (SELECT count(*)::int FROM m WHERE m.contact = l.contact AND m.direction = 'in'
          AND (n.last_outbound_at IS NULL OR m.at > n.last_outbound_at)) AS unanswered
      FROM last l JOIN n USING (contact) ${where}`;
  }

  async conversations(organizationId: string, q: { search?: string; skip: number; take: number }) {
    const like = q.search ? escapeLike(q.search.trim()) : null;
    // The customer's number by its start; the name as rawasi_search_key keeps Arabic (أحمد = احمد).
    const where = like
      ? Prisma.sql`WHERE l.contact LIKE ${`${like.replace(/^\+/, '')}%`}
          OR rawasi_search_key(n.contact_name) LIKE ${`%${escapeLike(searchKey(q.search ?? ''))}%`}`
      : Prisma.empty;
    const base = this.inbox(organizationId, where);
    const [rows, count] = await Promise.all([
      this.prisma.$queryRaw<InboxRow[]>(
        Prisma.sql`${base} ORDER BY l.at DESC, l.contact LIMIT ${q.take} OFFSET ${q.skip}`,
      ),
      this.prisma.$queryRaw<{ n: number }[]>(
        Prisma.sql`SELECT count(*)::int AS n FROM (${base}) x`,
      ),
    ]);
    return { rows: rows.map(toConversation), total: count[0]?.n ?? 0 };
  }

  async conversation(organizationId: string, contact: string) {
    const [row] = await this.prisma.$queryRaw<InboxRow[]>(
      this.inbox(organizationId, Prisma.sql`WHERE l.contact = ${contact}`),
    );
    return row ? toConversation(row) : null;
  }

  async thread(organizationId: string, contact: string, q: { skip: number; take: number }) {
    const where = { organizationId, contact };
    const [rows, total] = await Promise.all([
      this.prisma.whatsAppMessage.findMany({
        where,
        orderBy: [{ at: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
        select: {
          id: true,
          waMessageId: true,
          direction: true,
          type: true,
          text: true,
          status: true,
          error: true,
          at: true,
          sentBy: { select: { id: true, name: true } },
        },
      }),
      this.prisma.whatsAppMessage.count({ where }),
    ]);
    return {
      rows: rows.map((r): MessageRow => ({ ...r, direction: r.direction as 'in' | 'out' })),
      total,
    };
  }

  async markSentBy(organizationId: string, waMessageId: string, userId: string) {
    await this.prisma.whatsAppMessage.updateMany({
      where: { organizationId, waMessageId },
      data: { sentById: userId },
    });
  }
}
