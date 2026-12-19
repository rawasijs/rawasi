import { Logger } from '@nestjs/common';
import {
  NotifyError,
  type Channel,
  type DeliveryLog,
  type DeliveryRecord,
  type InAppMessage,
  type InAppStore,
  type PushSender,
  type SendReceipt,
} from '@rawasi/notify';
import type { Db } from '../../database/prisma.service';
import { isOptional } from './catalog';

/**
 * The bell: what the Notifier sends `in_app` is a row of `notifications`, and a push to each of the
 * person's phones (`push_devices`) when `push` is given. A phone Expo says is gone is forgotten; a
 * push that fails never undoes the bell.
 */
export class PrismaInAppNotifications implements InAppStore {
  private readonly logger = new Logger(PrismaInAppNotifications.name);

  constructor(
    private readonly db: Db,
    private readonly push?: PushSender,
  ) {}

  async create(m: InAppMessage): Promise<SendReceipt> {
    const row = await this.db.notification.create({
      data: {
        userId: m.userId,
        templateKey: m.templateKey,
        title: m.title,
        body: m.body,
        link: m.link ?? null,
      },
    });
    if (this.push) await this.pushTo(m, this.push);
    return { providerMessageId: row.id };
  }

  private async pushTo(m: InAppMessage, push: PushSender): Promise<void> {
    const devices = await this.db.pushDevice.findMany({
      where: { userId: m.userId },
      select: { token: true },
    });
    for (const { token } of devices) {
      try {
        await push.send({
          tokens: [token],
          title: m.title,
          body: m.body,
          ...(m.link ? { data: { link: m.link } } : {}),
        });
      } catch (e) {
        if (e instanceof NotifyError && e.reason === 'DeviceNotRegistered')
          await this.db.pushDevice.deleteMany({ where: { token } });
        else this.logger.warn(`A push was not sent: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
}

/** Every attempt on every channel, the address already masked by the Notifier. */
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
        segments: e.segments ?? null,
      },
    });
  }
}

/**
 * The Notifier's `allows`: an optional notification (`NOTIFICATION_CHOICES`) reaches a person on
 * a channel unless they turned it off there; every other one always does.
 */
export function preferencesOf(db: Db) {
  return async (userId: string, templateKey: string, channel: Channel): Promise<boolean> => {
    if (!isOptional(templateKey, channel)) return true;
    const out = await db.notificationOptOut.findUnique({
      where: { userId_templateKey_channel: { userId, templateKey, channel } },
    });
    return out === null;
  };
}
