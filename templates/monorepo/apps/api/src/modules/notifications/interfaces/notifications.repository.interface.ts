import type { Notification, NotificationDelivery } from '../../../generated/prisma';
import type { NotificationDeliveriesQueryDto } from '../dto/notification.dto';

export const NOTIFICATIONS_REPOSITORY = Symbol('NOTIFICATIONS_REPOSITORY');

export type NotificationRow = Notification;
export type DeliveryRow = NotificationDelivery;

/** The bell, the delivery log and the opt-outs. A person's rows are always filtered by them. */
export interface INotificationsRepository {
  list(
    userId: string,
    q: { skip: number; take: number; unread?: boolean },
  ): Promise<{ rows: NotificationRow[]; total: number }>;
  unread(userId: string): Promise<number>;
  markRead(userId: string, ids: readonly string[] | 'all', at: Date): Promise<number>;
  optOuts(userId: string): Promise<{ templateKey: string; channel: string }[]>;
  setOptOut(userId: string, templateKey: string, channel: string, out: boolean): Promise<void>;
  deliveries(q: NotificationDeliveriesQueryDto): Promise<{ rows: DeliveryRow[]; total: number }>;
  /** A phone of this person's gets their pushes (a token another person had moves to them). */
  addDevice(userId: string, token: string, platform: string | null, at: Date): Promise<void>;
  /** That phone no longer gets this person's pushes (signed out). */
  removeDevice(userId: string, token: string): Promise<void>;
  /** Removes read notifications and log entries older than these instants. */
  prune(
    readBefore: Date,
    loggedBefore: Date,
  ): Promise<{ notifications: number; deliveries: number }>;
}
