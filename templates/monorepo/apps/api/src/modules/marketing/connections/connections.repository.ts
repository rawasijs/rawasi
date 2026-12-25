import { Injectable } from '@nestjs/common';
import type { ConversionEvent, ConversionProviderName } from '@rawasi/marketing/server';
import { Prisma } from '../../../generated/prisma';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  ConnectionRow,
  DeliveryStatus,
  IConnectionsRepository,
} from './interfaces/connections.repository.interface';

const connection = {
  provider: true,
  enabled: true,
  secret: true,
  testCode: true,
  url: true,
} as const;
const toConnection = (row: { provider: string } & Omit<ConnectionRow, 'provider'>) => ({
  ...row,
  provider: row.provider as ConversionProviderName,
});

const told = {
  event: true,
  entityType: true,
  entityId: true,
  reference: true,
  value: true,
  happenedAt: true,
} as const;

@Injectable()
export class ConnectionsRepository implements IConnectionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async all(db: Db = this.prisma) {
    return (await db.marketingConnection.findMany({ select: connection })).map(toConnection);
  }

  async find(provider: ConversionProviderName, db: Db = this.prisma) {
    const row = await db.marketingConnection.findUnique({
      where: { provider },
      select: connection,
    });
    return row && toConnection(row);
  }

  async save({ provider, ...data }: ConnectionRow, db: Db = this.prisma) {
    await upserting(() =>
      db.marketingConnection.upsert({
        where: { provider },
        create: { provider, ...data },
        update: data,
      }),
    );
  }

  async stats(since: Date, db: Db = this.prisma) {
    const [counts, last] = await Promise.all([
      db.marketingDelivery.groupBy({
        by: ['provider', 'status'],
        where: { createdAt: { gte: since } },
        _count: true,
      }),
      db.marketingDelivery.groupBy({
        by: ['provider'],
        where: { status: 'sent' },
        _max: { sentAt: true },
      }),
    ]);
    const providers = [...new Set([...counts, ...last].map((r) => r.provider))];
    const count = (provider: string, status: DeliveryStatus) =>
      counts.find((r) => r.provider === provider && r.status === status)?._count ?? 0;
    return providers.map((provider) => ({
      provider,
      sent: count(provider, 'sent'),
      failed: count(provider, 'failed'),
      lastSentAt: last.find((r) => r.provider === provider)?._max.sentAt ?? null,
    }));
  }

  async deliveries(q: Parameters<IConnectionsRepository['deliveries']>[0], db: Db = this.prisma) {
    const where: Prisma.MarketingDeliveryWhereInput = {
      ...(q.provider ? { provider: q.provider } : {}),
      ...(q.status ? { status: q.status } : {}),
    };
    const [rows, total] = await Promise.all([
      db.marketingDelivery.findMany({
        where,
        select: {
          id: true,
          provider: true,
          status: true,
          attempts: true,
          error: true,
          sentAt: true,
          conversion: { select: told },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.marketingDelivery.count({ where }),
    ]);
    return {
      rows: rows.map(({ conversion: { event, value, ...about }, ...row }) => ({
        ...row,
        ...about,
        provider: row.provider as ConversionProviderName,
        status: row.status as DeliveryStatus,
        event: event as ConversionEvent,
        value: value === null ? null : Number(value),
      })),
      total,
    };
  }

  async deliveryOf(provider: ConversionProviderName, conversionId: string, db: Db = this.prisma) {
    const { id, status } = await upserting(() =>
      db.marketingDelivery.upsert({
        where: { provider_conversionId: { provider, conversionId } },
        create: { provider, conversionId },
        update: {},
        select: { id: true, status: true },
      }),
    );
    return { id, status: status as DeliveryStatus };
  }

  async findDelivery(id: string, db: Db = this.prisma) {
    const row = await db.marketingDelivery.findUnique({
      where: { id },
      select: { id: true, provider: true, conversionId: true, status: true, attempts: true },
    });
    return (
      row && {
        ...row,
        provider: row.provider as ConversionProviderName,
        status: row.status as DeliveryStatus,
      }
    );
  }

  async updateDelivery(
    id: string,
    data: { status?: DeliveryStatus; attempts: number; error: string | null; sentAt?: Date },
    db: Db = this.prisma,
  ) {
    // Its record may have been deleted meanwhile, and the delivery with it.
    await db.marketingDelivery.updateMany({ where: { id }, data });
  }

  async waitAgain(provider: ConversionProviderName, since: Date, db: Db = this.prisma) {
    const failed = await db.marketingDelivery.findMany({
      where: { provider, status: 'failed', createdAt: { gte: since } },
      select: { id: true },
    });
    const ids = failed.map((d) => d.id);
    await db.marketingDelivery.updateMany({
      where: { id: { in: ids }, status: 'failed' },
      data: { status: 'pending', attempts: 0, error: null },
    });
    return ids;
  }

  async prune(before: Date, db: Db = this.prisma) {
    const signals = await db.marketingConversion.updateMany({
      where: { happenedAt: { lt: before }, signals: { not: Prisma.DbNull } },
      data: { signals: Prisma.DbNull },
    });
    const deliveries = await db.marketingDelivery.deleteMany({
      where: { createdAt: { lt: before } },
    });
    return signals.count + deliveries.count;
  }
}
