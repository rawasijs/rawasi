import type { WebhookStore } from '@rawasi/webhooks';

export const WEBHOOKS_REPOSITORY = Symbol('WEBHOOKS_REPOSITORY');

export const DELIVERY_STATUSES = ['waiting', 'delivered', 'failed'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export interface EndpointRow {
  id: string;
  scopeId: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  pausedAt: Date | null;
  createdById: string | null;
  createdAt: Date;
}
export interface DeliveryRow {
  id: string;
  endpointId: string;
  event: string;
  data: unknown;
  status: DeliveryStatus;
  attempts: number;
  nextAttemptAt: Date | null;
  statusCode: number | null;
  problem: string | null;
  durationMs: number | null;
  createdAt: Date;
}
export interface NewDelivery {
  id: string;
  endpointId: string;
  event: string;
  onceKey: string;
  data: Record<string, unknown>;
  nextAttemptAt: Date;
}

/** `recordAttempt` and the rest of WebhookStore are @rawasi/webhooks' own. */
export interface IWebhooksRepository extends WebhookStore {
  /** All of a scope's: a few. */
  ofScope(scopeId: string): Promise<EndpointRow[]>;
  page(
    scopeId: string,
    q: { search?: string; skip: number; take: number },
  ): Promise<{ rows: EndpointRow[]; total: number }>;
  find(scopeId: string, id: string): Promise<EndpointRow | null>;
  byId(id: string): Promise<EndpointRow | null>;
  create(row: Omit<EndpointRow, 'pausedAt' | 'createdAt'>): Promise<EndpointRow>;
  /** Turned on, it starts with no failure behind it. */
  update(
    id: string,
    data: Partial<Pick<EndpointRow, 'name' | 'url' | 'events' | 'isActive' | 'secret'>>,
  ): Promise<EndpointRow>;
  remove(id: string): Promise<void>;

  /** What was said before to the same endpoint, by its `onceKey`, is left out. */
  addDeliveries(rows: NewDelivery[]): Promise<void>;
  delivery(id: string): Promise<DeliveryRow | null>;
  /**
   * Takes one that waits for a try that is due, until `until`: false when another worker has it, or
   * it is not its time.
   */
  take(id: string, now: Date, until: Date): Promise<boolean>;
  /** Not sent, and not tried again by itself. */
  giveUp(id: string, problem: string): Promise<void>;
  /** From the start, as a person asked; false when it still waits. */
  again(endpointId: string, id: string, now: Date): Promise<boolean>;
  deliveries(q: {
    endpointId: string;
    status?: DeliveryStatus;
    skip: number;
    take: number;
  }): Promise<{ rows: DeliveryRow[]; total: number }>;
  /** Those whose time came a while ago and nobody tried: their job was lost. */
  late(before: Date, take: number): Promise<string[]>;
  /** Deleted, those older than this. */
  forget(before: Date): Promise<number>;
  person(id: string): Promise<{ id: string; email: string; locale: string } | null>;
}
