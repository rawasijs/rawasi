import type { ConversionEvent, ConversionProviderName } from '@rawasi/marketing/server';
import type { Db } from '../../../../database/prisma.service';

export const CONNECTIONS_REPOSITORY = Symbol('CONNECTIONS_REPOSITORY');

export const DELIVERY_STATUSES = ['pending', 'sent', 'failed'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** How a platform is connected, as it is kept: its secret sealed. */
export interface ConnectionRow {
  provider: ConversionProviderName;
  enabled: boolean;
  secret: string | null;
  testCode: string | null;
  /** The webhook's address. */
  url: string | null;
}

/** One thing told, or still to be told, to one platform. */
export interface DeliveryRow {
  id: string;
  provider: ConversionProviderName;
  conversionId: string;
  status: DeliveryStatus;
  attempts: number;
}

/** A delivery as the staff read it: with what it told of. */
export interface DeliveryView extends Omit<DeliveryRow, 'conversionId'> {
  error: string | null;
  sentAt: Date | null;
  event: ConversionEvent;
  entityType: string;
  entityId: string;
  reference: string | null;
  value: number | null;
  happenedAt: Date;
}

export interface ProviderStats {
  provider: string;
  sent: number;
  failed: number;
  lastSentAt: Date | null;
}

export interface IConnectionsRepository {
  all(db?: Db): Promise<ConnectionRow[]>;
  find(provider: ConversionProviderName, db?: Db): Promise<ConnectionRow | null>;
  save(row: ConnectionRow, db?: Db): Promise<void>;
  /** How many were taken and refused since then, and when one was last taken. */
  stats(since: Date, db?: Db): Promise<ProviderStats[]>;
  deliveries(
    q: { provider?: ConversionProviderName; status?: DeliveryStatus; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: DeliveryView[]; total: number }>;
  /** The one delivery of a conversion to a platform, made if it is not there. */
  deliveryOf(
    provider: ConversionProviderName,
    conversionId: string,
    db?: Db,
  ): Promise<{ id: string; status: DeliveryStatus }>;
  findDelivery(id: string, db?: Db): Promise<DeliveryRow | null>;
  updateDelivery(
    id: string,
    data: { status?: DeliveryStatus; attempts: number; error: string | null; sentAt?: Date },
    db?: Db,
  ): Promise<void>;
  /** Those a platform refused since then, waiting again; their ids. */
  waitAgain(provider: ConversionProviderName, since: Date, db?: Db): Promise<string[]>;
  /** What matched requests older than this to adverts, and deliveries as old, forgotten: how many. */
  prune(before: Date, db?: Db): Promise<number>;
}
