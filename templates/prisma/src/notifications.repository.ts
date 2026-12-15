import type { Prisma } from '@prisma/client';
import type {
  DeliveryLog,
  DeliveryRecord,
  InAppMessage,
  InAppStore,
  SendReceipt,
} from '@rawasi/notify';
import type { Db } from './db';

export class PrismaInAppNotifications implements InAppStore {
  constructor(private readonly db: Db) {}

  async create(m: InAppMessage): Promise<SendReceipt> {
    const row = await this.db.notification.create({
      data: {
        userId: m.userId,
        templateKey: m.templateKey,
        title: m.title,
        body: m.body,
        link: m.link ?? null,
        data: (m.data ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    return { providerMessageId: row.id };
  }

  /** The bell: newest first, paginated, with the unread count. */
  async list(userId: string, page: number, limit: number) {
    const [data, total, unread] = await Promise.all([
      this.db.notification.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.notification.count({ where: { userId } }),
      this.db.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { data, total, unread };
  }

  async markRead(userId: string, ids: readonly string[] | 'all', at: Date): Promise<number> {
    const res = await this.db.notification.updateMany({
      where: { userId, readAt: null, ...(ids === 'all' ? {} : { id: { in: [...ids] } }) },
      data: { readAt: at },
    });
    return res.count;
  }
}

export class PrismaDeliveryLog implements DeliveryLog {
  constructor(private readonly db: Db) {}

  async record(e: DeliveryRecord): Promise<void> {
    await this.db.notificationDelivery.create({
      data: {
        channel: e.channel,
        templateKey: e.templateKey,
        recipient: e.recipient,
        provider: e.provider,
        status: e.status,
        reason: e.reason ?? null,
        retriable: e.retriable ?? null,
        providerMessageId: e.providerMessageId ?? null,
        at: e.at,
        subjectType: e.subjectType ?? null,
        subjectId: e.subjectId ?? null,
      },
    });
  }

  /** What was sent about one record, newest first: for that record's page. */
  async forSubject(type: string, id: string, limit: number): Promise<DeliveryRecord[]> {
    const rows = await this.db.notificationDelivery.findMany({
      where: { subjectType: type, subjectId: id },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    return rows.map((r) => ({
      channel: r.channel as DeliveryRecord['channel'],
      templateKey: r.templateKey,
      recipient: r.recipient,
      provider: r.provider,
      status: r.status as DeliveryRecord['status'],
      ...(r.reason ? { reason: r.reason } : {}),
      ...(r.retriable !== null ? { retriable: r.retriable } : {}),
      providerMessageId: r.providerMessageId,
      at: r.at,
      subjectType: type,
      subjectId: id,
    }));
  }
}
