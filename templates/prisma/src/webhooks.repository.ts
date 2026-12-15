import type { Prisma } from '@prisma/client';
import type { Delivery, SendResult, WebhookStore } from '@rawasi/webhooks';
import type { Db } from './db';

export class PrismaWebhookStore implements WebhookStore {
  constructor(
    private readonly db: Db,
    /** Opens an endpoint's sealed secret (SecretBox.open with context `webhook:<id>`). */
    private readonly openSecret: (sealed: string, endpointId: string) => string,
  ) {}

  /** One delivery per endpoint subscribed to the event (and in its scope). Call it from the event handler. */
  async enqueue(event: string, data: unknown, scopeId: string | null, now: Date): Promise<number> {
    const endpoints = await this.db.webhookEndpoint.findMany({
      where: {
        paused: false,
        events: { has: event },
        ...(scopeId ? { OR: [{ scopeId }, { scopeId: null }] } : {}),
      },
      select: { id: true },
    });
    if (endpoints.length === 0) return 0;
    const res = await this.db.webhookDelivery.createMany({
      data: endpoints.map((e) => ({
        endpointId: e.id,
        event,
        data: data as Prisma.InputJsonValue,
        scopeId,
        nextAttemptAt: now,
      })),
    });
    return res.count;
  }

  /** Deliveries due now, ready for `dispatchDelivery`. */
  async findDue(now: Date, limit: number): Promise<Delivery[]> {
    const rows = await this.db.webhookDelivery.findMany({
      where: { status: 'retrying', nextAttemptAt: { lte: now }, endpoint: { paused: false } },
      include: { endpoint: true },
      orderBy: [{ nextAttemptAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      endpointId: r.endpointId,
      url: r.endpoint.url,
      secret: this.openSecret(r.endpoint.secretSealed, r.endpointId),
      event: r.event,
      data: r.data,
      ...(r.scopeId ? { scopeId: r.scopeId } : {}),
      createdAt: r.createdAt,
      attempts: r.attempts,
    }));
  }

  async recordAttempt(
    deliveryId: string,
    result: SendResult,
    next: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'delivered' | 'retrying' | 'failed';
    },
  ): Promise<void> {
    await this.db.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        ...next,
        lastStatusCode: result.status,
        lastError: result.error ?? null,
        durationMs: result.durationMs,
      },
    });
  }

  async recordEndpointResult(endpointId: string, ok: boolean): Promise<number> {
    const row = await this.db.webhookEndpoint.update({
      where: { id: endpointId },
      data: { consecutiveFailures: ok ? 0 : { increment: 1 } },
      select: { consecutiveFailures: true },
    });
    return row.consecutiveFailures;
  }

  async pauseEndpoint(endpointId: string, reason: string): Promise<void> {
    await this.db.webhookEndpoint.update({
      where: { id: endpointId },
      data: { paused: true, pausedReason: reason },
    });
  }
}
