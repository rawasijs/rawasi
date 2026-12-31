import type { Actor } from '../../../common/authority';
import type { Paginated } from '@rawasi/shared';
import type {
  NotificationDeliveriesQueryDto,
  NotificationDeliveryDto,
  NotificationDto,
  NotificationPreferenceDto,
  NotificationsQueryDto,
  SetNotificationPreferenceDto,
} from '../dto/notification.dto';

export const NOTIFICATIONS_SERVICE = Symbol('NOTIFICATIONS_SERVICE');

/** A person's bell and preferences; the staff's delivery log. */
export interface INotificationsService {
  list(userId: string, q: NotificationsQueryDto): Promise<Paginated<NotificationDto>>;
  unread(userId: string): Promise<{ count: number }>;
  markRead(userId: string, ids: readonly string[] | undefined): Promise<{ count: number }>;
  preferences(actor: Actor): Promise<NotificationPreferenceDto[]>;
  setPreference(
    actor: Actor,
    dto: SetNotificationPreferenceDto,
  ): Promise<NotificationPreferenceDto[]>;
  addDevice(userId: string, token: string, platform: string | null): Promise<void>;
  removeDevice(userId: string, token: string): Promise<void>;
  deliveries(q: NotificationDeliveriesQueryDto): Promise<Paginated<NotificationDeliveryDto>>;
}
