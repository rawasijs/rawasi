import type {
  Channel,
  DeliveryLog,
  DeliveryRecord,
  InAppMessage,
  InAppStore,
  SendReceipt,
} from '@rawasi/notify';
import type { Db } from '../../database/prisma.service';
import { isOptional } from './catalog';

/** The bell: what the Notifier sends `in_app` is a row of `notifications`. */
export class PrismaInAppNotifications implements InAppStore {
  constructor(private readonly db: Db) {}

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
    return { providerMessageId: row.id };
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
