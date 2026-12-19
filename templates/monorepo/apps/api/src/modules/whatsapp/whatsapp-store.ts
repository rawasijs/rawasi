import { isNewerStatus, type InboundMessage, type InboundStatus } from '@rawasi/whatsapp';
import type { ConversationSummary, StoredMessage, WhatsAppStore } from '@rawasi/nest-whatsapp';
import type { PrismaService } from '../../database/prisma.service';
import type { IWhatsAppRepository } from './interfaces/whatsapp.repository.interface';

/**
 * `@rawasi/nest-whatsapp`'s store: each message kept with the organization whose number it went
 * through. A message for a number no organization has connected is dropped (Meta redelivers
 * nothing we would want).
 */
export class PrismaWhatsAppStore implements WhatsAppStore {
  constructor(
    private readonly db: PrismaService,
    private readonly repo: IWhatsAppRepository,
  ) {}

  private async organizationOf(phoneNumberId: string): Promise<string | null> {
    return (await this.repo.numberByPhone(phoneNumberId))?.organizationId ?? null;
  }

  /** False for a repeat (Meta redelivers webhooks) or a number that is not ours. */
  async saveInbound(m: InboundMessage): Promise<boolean> {
    const organizationId = await this.organizationOf(m.phoneNumberId);
    if (!organizationId) return false;
    const res = await this.db.whatsAppMessage.createMany({
      data: [
        {
          organizationId,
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

  async saveOutbound(m: {
    phoneNumberId: string;
    waMessageId: string;
    to: string;
    type: string;
    text?: string | null;
    at: Date;
  }): Promise<void> {
    const organizationId = await this.organizationOf(m.phoneNumberId);
    if (!organizationId) return;
    await this.db.whatsAppMessage.create({
      data: {
        organizationId,
        phoneNumberId: m.phoneNumberId,
        waMessageId: m.waMessageId,
        direction: 'out',
        contact: m.to.replace(/^\+/, ''),
        type: m.type,
        text: m.text ?? null,
        status: 'sent',
        at: m.at,
      },
    });
  }

  /** A delivery status, only when it moves forward (a late "delivered" never replaces "read"). */
  async applyStatus(s: InboundStatus): Promise<boolean> {
    const row = await this.db.whatsAppMessage.findUnique({
      where: { waMessageId: s.messageId },
      select: { status: true },
    });
    if (!row || !isNewerStatus(row.status as InboundStatus['status'] | null, s.status))
      return false;
    const res = await this.db.whatsAppMessage.updateMany({
      where: { waMessageId: s.messageId, status: row.status },
      data: { status: s.status, error: s.error ?? undefined },
    });
    return res.count === 1;
  }

  /** When the customer last wrote to that number: the 24 hours are counted per number. */
  async lastInboundAt(contact: string, phoneNumberId?: string): Promise<Date | null> {
    const row = await this.db.whatsAppMessage.findFirst({
      where: { contact, direction: 'in', ...(phoneNumberId ? { phoneNumberId } : {}) },
      orderBy: { at: 'desc' },
      select: { at: true },
    });
    return row?.at ?? null;
  }

  // The inbox is served per organization by WhatsAppService (the package's inbox routes are off);
  // these answer for one number, as the port asks.
  async conversations(q: {
    page: number;
    limit: number;
    search?: string;
    phoneNumberId?: string;
  }): Promise<{ data: ConversationSummary[]; total: number }> {
    const organizationId = q.phoneNumberId ? await this.organizationOf(q.phoneNumberId) : null;
    if (!organizationId) return { data: [], total: 0 };
    const { rows, total } = await this.repo.conversations(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return { data: rows, total };
  }

  async thread(
    contact: string,
    q: { page: number; limit: number; phoneNumberId?: string },
  ): Promise<{ data: StoredMessage[]; total: number }> {
    const organizationId = q.phoneNumberId ? await this.organizationOf(q.phoneNumberId) : null;
    if (!organizationId) return { data: [], total: 0 };
    const { rows, total } = await this.repo.thread(organizationId, contact, {
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return {
      data: rows.map((r) => ({
        id: r.id,
        waMessageId: r.waMessageId,
        direction: r.direction,
        contact,
        contactName: null,
        type: r.type,
        text: r.text,
        media: null,
        status: r.status,
        at: r.at,
      })),
      total,
    };
  }
}
