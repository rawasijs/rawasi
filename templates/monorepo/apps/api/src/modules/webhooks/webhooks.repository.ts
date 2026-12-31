import { Injectable } from '@nestjs/common';
import type { SendResult } from '@rawasi/webhooks';
import { ignoringCase } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type {
  DeliveryRow,
  DeliveryStatus,
  EndpointRow,
  IWebhooksRepository,
  NewDelivery,
} from './interfaces/webhooks.repository.interface';

const toEndpoint = (r: Prisma.WebhookEndpointGetPayload<object>): EndpointRow => ({
  ...r,
  events: Array.isArray(r.events) ? r.events.filter((e) => typeof e === 'string') : [],
});
const toDelivery = (r: Prisma.WebhookDeliveryGetPayload<object>): DeliveryRow => ({
  ...r,
  status: r.status as DeliveryStatus,
});

@Injectable()
export class WebhooksRepository implements IWebhooksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async ofScope(scopeId: string) {
    return (await this.prisma.webhookEndpoint.findMany({ where: { scopeId } })).map(toEndpoint);
  }

  async page(scopeId: string, q: { search?: string; skip: number; take: number }) {
    const where: Prisma.WebhookEndpointWhereInput = {
      scopeId,
      ...(q.search ? { name: ignoringCase({ contains: q.search }) } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.webhookEndpoint.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...{ skip: q.skip, take: q.take },
      }),
      this.prisma.webhookEndpoint.count({ where }),
    ]);
    return { rows: rows.map(toEndpoint), total };
  }

  async find(scopeId: string, id: string) {
    const row = await this.prisma.webhookEndpoint.findFirst({ where: { id, scopeId } });
    return row && toEndpoint(row);
  }

  async byId(id: string) {
    const row = await this.prisma.webhookEndpoint.findUnique({ where: { id } });
    return row && toEndpoint(row);
  }

  async create(data: Omit<EndpointRow, 'pausedAt' | 'createdAt'>) {
    return toEndpoint(await this.prisma.webhookEndpoint.create({ data }));
  }

  async update(
    id: string,
    data: Partial<Pick<EndpointRow, 'name' | 'url' | 'events' | 'isActive' | 'secret'>>,
  ) {
    return toEndpoint(
      await this.prisma.webhookEndpoint.update({
        where: { id },
        data: { ...data, ...(data.isActive ? { pausedAt: null, failures: 0 } : {}) },
      }),
    );
  }

  async remove(id: string) {
    await this.prisma.webhookEndpoint.delete({ where: { id } });
  }

  async addDeliveries(rows: NewDelivery[]) {
    await this.prisma.webhookDelivery.createMany({
      data: rows.map((r) => ({ ...r, data: r.data as Prisma.InputJsonObject })),
      skipDuplicates: true,
    });
  }

  async delivery(id: string) {
    const row = await this.prisma.webhookDelivery.findUnique({ where: { id } });
    return row && toDelivery(row);
  }

  async take(id: string, now: Date, until: Date) {
    const { count } = await this.prisma.webhookDelivery.updateMany({
      where: { id, status: 'waiting', nextAttemptAt: { lte: now } },
      data: { nextAttemptAt: until },
    });
    return count === 1;
  }

  async giveUp(id: string, problem: string) {
    await this.prisma.webhookDelivery.update({
      where: { id },
      data: { status: 'failed', nextAttemptAt: null, statusCode: null, problem },
    });
  }

  async again(endpointId: string, id: string, now: Date) {
    const { count } = await this.prisma.webhookDelivery.updateMany({
      where: { id, endpointId, status: { not: 'waiting' } },
      data: { status: 'waiting', attempts: 0, nextAttemptAt: now },
    });
    return count === 1;
  }

  async deliveries(q: { endpointId: string; status?: DeliveryStatus; skip: number; take: number }) {
    const where = { endpointId: q.endpointId, ...(q.status ? { status: q.status } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.webhookDelivery.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...{ skip: q.skip, take: q.take },
      }),
      this.prisma.webhookDelivery.count({ where }),
    ]);
    return { rows: rows.map(toDelivery), total };
  }

  async late(before: Date, take: number) {
    const rows = await this.prisma.webhookDelivery.findMany({
      where: { status: 'waiting', nextAttemptAt: { lte: before } },
      orderBy: { nextAttemptAt: 'asc' },
      select: { id: true },
      take,
    });
    return rows.map((r) => r.id);
  }

  async forget(before: Date) {
    const { count } = await this.prisma.webhookDelivery.deleteMany({
      where: { createdAt: { lt: before } },
    });
    return count;
  }

  person(id: string) {
    return this.prisma.user.findFirst({
      where: { id, isActive: true },
      select: { id: true, email: true, locale: true },
    });
  }

  async recordAttempt(
    id: string,
    result: SendResult,
    next: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'delivered' | 'retrying' | 'failed';
    },
  ) {
    // Deleted with its endpoint while it was being sent: nothing to write.
    await this.prisma.webhookDelivery.updateMany({
      where: { id },
      data: {
        ...{ attempts: next.attempts, nextAttemptAt: next.nextAttemptAt },
        status: next.status === 'retrying' ? 'waiting' : next.status,
        ...{ statusCode: result.status, durationMs: result.durationMs },
        problem: result.error ?? null,
      },
    });
  }

  async recordEndpointResult(id: string, ok: boolean) {
    await this.prisma.webhookEndpoint.updateMany({
      where: { id },
      data: { failures: ok ? 0 : { increment: 1 } },
    });
    const row = await this.prisma.webhookEndpoint.findUnique({
      where: { id },
      select: { failures: true },
    });
    return row?.failures ?? 0;
  }

  async pauseEndpoint(id: string) {
    await this.prisma.webhookEndpoint.updateMany({
      where: { id, isActive: true },
      data: { isActive: false, pausedAt: new Date() },
    });
  }
}
