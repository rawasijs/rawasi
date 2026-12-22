import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { NotificationDeliveriesQueryDto } from './dto/notification.dto';
import type {
  DeliveryRow,
  INotificationsRepository,
  NotificationRow,
} from './interfaces/notifications.repository.interface';

@Injectable()
export class NotificationsRepository implements INotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    q: { skip: number; take: number; unread?: boolean },
  ): Promise<{ rows: NotificationRow[]; total: number }> {
    const where: Prisma.NotificationWhereInput = { userId, ...(q.unread ? { readAt: null } : {}) };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { rows, total };
  }

  unread(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, ids: readonly string[] | 'all', at: Date): Promise<number> {
    const res = await this.prisma.notification.updateMany({
      where: { userId, readAt: null, ...(ids === 'all' ? {} : { id: { in: [...ids] } }) },
      data: { readAt: at },
    });
    return res.count;
  }

  optOuts(userId: string): Promise<{ templateKey: string; channel: string }[]> {
    return this.prisma.notificationOptOut.findMany({
      where: { userId },
      select: { templateKey: true, channel: true },
    });
  }

  async setOptOut(userId: string, templateKey: string, channel: string, out: boolean) {
    if (out)
      await upserting(() =>
        this.prisma.notificationOptOut.upsert({
          where: { userId_templateKey_channel: { userId, templateKey, channel } },
          create: { userId, templateKey, channel },
          update: {},
        }),
      );
    else
      await this.prisma.notificationOptOut.deleteMany({ where: { userId, templateKey, channel } });
  }

  async deliveries(
    q: NotificationDeliveriesQueryDto,
  ): Promise<{ rows: DeliveryRow[]; total: number }> {
    const where: Prisma.NotificationDeliveryWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.channel ? { channel: q.channel } : {}),
      ...(q.templateKey ? { templateKey: q.templateKey } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notificationDelivery.findMany({
        where,
        orderBy: [{ at: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.prisma.notificationDelivery.count({ where }),
    ]);
    return { rows, total };
  }

  async addDevice(userId: string, token: string, platform: string | null, at: Date) {
    await upserting(() =>
      this.prisma.pushDevice.upsert({
        where: { token },
        create: { token, userId, platform, createdAt: at, lastSeenAt: at },
        update: { userId, platform, lastSeenAt: at },
      }),
    );
  }

  async removeDevice(userId: string, token: string) {
    await this.prisma.pushDevice.deleteMany({ where: { token, userId } });
  }

  async prune(readBefore: Date, loggedBefore: Date) {
    const [notifications, deliveries] = await this.prisma.$transaction([
      this.prisma.notification.deleteMany({ where: { readAt: { lt: readBefore } } }),
      this.prisma.notificationDelivery.deleteMany({ where: { at: { lt: loggedBefore } } }),
    ]);
    return { notifications: notifications.count, deliveries: deliveries.count };
  }
}
