import { randomUUID } from 'node:crypto';
import { signPayload, webhookHeaderNames } from './signature';
import { nextAttemptAt, shouldPause, PAUSE_AFTER_CONSECUTIVE_FAILURES } from './schedule';
import type { SendInput, SendResult } from './sender';

/** One event for one endpoint, as the project's store keeps it. */
export interface Delivery {
  id: string;
  endpointId: string;
  url: string;
  /** The endpoint's secret, already opened (it is sealed at rest). */
  secret: string;
  event: string;
  /** What happened: ids only, never personal data. */
  data: unknown;
  /** Which merchant / tenant / organization the event is about, if the project has one. */
  scopeId?: string;
  createdAt: Date;
  /** Tries made so far. */
  attempts: number;
}

/** The persistence a project implements (Prisma, TypeORM). */
export interface WebhookStore {
  /** Saves this try's result and when to try again (null: delivered or given up). */
  recordAttempt(
    deliveryId: string,
    result: SendResult,
    next: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'delivered' | 'retrying' | 'failed';
    },
  ): Promise<void>;
  /** Resets the endpoint's failure count on success; increments it on failure and returns it. */
  recordEndpointResult(endpointId: string, ok: boolean): Promise<number>;
  pauseEndpoint(endpointId: string, reason: string): Promise<void>;
}

export interface DispatchDeps {
  store: WebhookStore;
  send: (input: SendInput) => Promise<SendResult>;
  /** Header prefix, e.g. `acme` → `x-acme-signature`. */
  headerPrefix: string;
  now?: () => Date;
  pauseThreshold?: number;
}

/** The body every receiver gets. */
export function deliveryBody(d: Delivery): string {
  return JSON.stringify({
    id: d.id,
    event: d.event,
    createdAt: d.createdAt.toISOString(),
    ...(d.scopeId ? { scopeId: d.scopeId } : {}),
    data: d.data,
  });
}

/**
 * Makes one try of one delivery: signs, sends, schedules the next try or gives up, and pauses
 * the endpoint after too many failures in a row. Call it from a queue job; it is safe to retry
 * because the store decides which deliveries are due.
 */
export async function dispatchDelivery(
  delivery: Delivery,
  deps: DispatchDeps,
): Promise<SendResult> {
  const now = (deps.now ?? (() => new Date()))();
  const body = deliveryBody(delivery);
  const names = webhookHeaderNames(deps.headerPrefix);
  const result = await deps.send({
    url: delivery.url,
    body,
    headers: {
      [names.event]: delivery.event,
      [names.delivery]: delivery.id,
      [names.signature]: signPayload(delivery.secret, body, Math.floor(now.getTime() / 1000)),
    },
  });

  const attempts = delivery.attempts + 1;
  const next = result.ok ? null : nextAttemptAt(attempts, now);
  await deps.store.recordAttempt(delivery.id, result, {
    attempts,
    nextAttemptAt: next,
    status: result.ok ? 'delivered' : next ? 'retrying' : 'failed',
  });

  const failures = await deps.store.recordEndpointResult(delivery.endpointId, result.ok);
  if (
    !result.ok &&
    shouldPause(failures, deps.pauseThreshold ?? PAUSE_AFTER_CONSECUTIVE_FAILURES)
  ) {
    await deps.store.pauseEndpoint(delivery.endpointId, `${failures} failed deliveries in a row`);
  }
  return result;
}

/** A test event a person sends from the screen to check their endpoint. */
export function pingDelivery(
  endpoint: { id: string; url: string; secret: string },
  now: Date,
): Delivery {
  return {
    id: randomUUID(),
    endpointId: endpoint.id,
    url: endpoint.url,
    secret: endpoint.secret,
    event: 'ping',
    data: {},
    createdAt: now,
    attempts: 0,
  };
}
