import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Channel } from '@rawasi/notify';
import { paginated, type Paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import type { Actor } from '../../common/authority';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { isOptional, NOTIFICATION_CHOICES } from './catalog';
import type {
  NotificationDeliveriesQueryDto,
  NotificationDeliveryDto,
  NotificationDto,
  NotificationPreferenceDto,
  NotificationsQueryDto,
  SetNotificationPreferenceDto,
} from './dto/notification.dto';
import {
  NOTIFICATIONS_REPOSITORY,
  type INotificationsRepository,
} from './interfaces/notifications.repository.interface';
import type { INotificationsService } from './interfaces/notifications.service.interface';

const shown = ({ userId: _u, ...row }: NotificationDto & { userId: string }): NotificationDto =>
  row;

/**
 * A person's in-app notifications (the bell: newest first, unread counted, read one by one or
 * all), the optional ones they turn off by channel, and for the app's staff the log of every
 * message sent (addresses masked).
 */
@Injectable()
export class NotificationsService implements INotificationsService {
  constructor(
    @Inject(NOTIFICATIONS_REPOSITORY) private readonly repo: INotificationsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(userId: string, q: NotificationsQueryDto): Promise<Paginated<NotificationDto>> {
    const { rows, total } = await this.repo.list(userId, {
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ...(q.unread ? { unread: true } : {}),
    });
    return paginated(rows.map(shown), total, q.page, q.limit);
  }

  async unread(userId: string): Promise<{ count: number }> {
    return { count: await this.repo.unread(userId) };
  }

  async markRead(userId: string, ids: readonly string[] | undefined): Promise<{ count: number }> {
    return { count: await this.repo.markRead(userId, ids ?? 'all', this.now()) };
  }

  async preferences(actor: Actor): Promise<NotificationPreferenceDto[]> {
    const off = new Set(
      (await this.repo.optOuts(actor.userId)).map((o) => `${o.templateKey}|${o.channel}`),
    );
    const offered = NOTIFICATION_CHOICES.filter(
      (c) => !c.permission || actor.isAdmin || actor.permissions.includes(c.permission),
    );
    return offered.map((c) => ({
      key: c.key,
      labelAr: c.label.ar,
      labelEn: c.label.en ?? c.label.ar,
      channels: c.channels.map((channel) => ({
        channel,
        enabled: !off.has(`${c.key}|${channel}`),
      })),
    }));
  }

  async setPreference(
    actor: Actor,
    dto: SetNotificationPreferenceDto,
  ): Promise<NotificationPreferenceDto[]> {
    if (!isOptional(dto.templateKey, dto.channel as Channel))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.NOTIFICATION_NOT_OPTIONAL,
        'This notification always goes out on this channel',
        { field: 'templateKey' },
      );
    await this.repo.setOptOut(actor.userId, dto.templateKey, dto.channel, !dto.enabled);
    return this.preferences(actor);
  }

  addDevice(userId: string, token: string, platform: string | null): Promise<void> {
    return this.repo.addDevice(userId, token, platform, this.now());
  }

  removeDevice(userId: string, token: string): Promise<void> {
    return this.repo.removeDevice(userId, token);
  }

  async deliveries(q: NotificationDeliveriesQueryDto): Promise<Paginated<NotificationDeliveryDto>> {
    const { rows, total } = await this.repo.deliveries(q);
    return paginated(
      rows.map(({ retriable: _r, providerMessageId: _p, ...row }): NotificationDeliveryDto => row),
      total,
      q.page,
      q.limit,
    );
  }
}
