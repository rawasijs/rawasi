import { describe, expect, it, vi } from 'vitest';
import type { Db } from '../../../database/prisma.service';
import { isOptional, NOTIFICATION_CHOICES } from '../catalog';
import type {
  NotificationDeliveriesQueryDto,
  NotificationsQueryDto,
} from '../dto/notification.dto';
import type { INotificationsRepository } from '../interfaces/notifications.repository.interface';
import { PruneNotificationsHandler } from '../jobs/prune-notifications.handler';
import { preferencesOf } from '../notification-stores';
import { NotificationsService } from '../notifications.service';

const NOW = new Date('2027-01-10T09:00:00Z');
const choice = NOTIFICATION_CHOICES[0];
const ADMIN = { userId: 'u1', isAdmin: true, permissions: [] };

function serviceWith(repo: Partial<INotificationsRepository>) {
  return new NotificationsService(repo as INotificationsRepository, () => NOW);
}

describe('NotificationsService', () => {
  it('pages a person’s bell, without their id in the rows', async () => {
    const row = {
      id: 'n1',
      userId: 'u1',
      templateKey: 'x',
      title: 't',
      body: 'b',
      link: null,
      readAt: null,
      createdAt: NOW,
    };
    const list = vi.fn().mockResolvedValue({ rows: [row], total: 21 });
    const page = await serviceWith({ list }).list('u1', {
      page: 2,
      limit: 20,
      unread: true,
    } as NotificationsQueryDto);
    expect(list).toHaveBeenCalledWith('u1', { skip: 20, take: 20, unread: true });
    expect(page.meta).toMatchObject({ total: 21, totalPages: 2 });
    expect(page.data[0]).not.toHaveProperty('userId');
  });

  it('marks the ones given read, or every unread one', async () => {
    const markRead = vi.fn().mockResolvedValue(3);
    const service = serviceWith({ markRead });
    expect(await service.markRead('u1', undefined)).toEqual({ count: 3 });
    expect(markRead).toHaveBeenCalledWith('u1', 'all', NOW);
    await service.markRead('u1', ['n1']);
    expect(markRead).toHaveBeenLastCalledWith('u1', ['n1'], NOW);
  });

  it('shows each optional notification by channel, and turns one off', async () => {
    if (!choice) return; // a project with no optional notification yet
    const optOuts = vi
      .fn()
      .mockResolvedValue([{ templateKey: choice.key, channel: choice.channels[0] }]);
    const setOptOut = vi.fn();
    const service = serviceWith({ optOuts, setOptOut });
    const prefs = await service.preferences(ADMIN);
    expect(prefs[0]!.channels[0]).toEqual({ channel: choice.channels[0], enabled: false });
    await service.setPreference(ADMIN, {
      templateKey: choice.key,
      channel: choice.channels[0]!,
      enabled: false,
    });
    expect(setOptOut).toHaveBeenCalledWith('u1', choice.key, choice.channels[0], true);
  });

  it('offers the staff’s choices to nobody else', async () => {
    const service = serviceWith({ optOuts: vi.fn().mockResolvedValue([]) });
    const keys = async (permissions: string[]) =>
      (await service.preferences({ userId: 'u2', isAdmin: false, permissions })).map((c) => c.key);
    expect(await keys([])).not.toContain('problems.found');
    expect(await keys(['problems:view'])).toContain('problems.found');
  });

  it('refuses to turn off what always goes out', async () => {
    await expect(
      serviceWith({}).setPreference(ADMIN, {
        templateKey: 'auth.reset-code',
        channel: 'sms',
        enabled: false,
      }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'NOTIFICATION_NOT_OPTIONAL' }] } });
    expect(isOptional('auth.reset-code', 'sms')).toBe(false);
  });

  it('shows the delivery log without the provider’s ids', async () => {
    const deliveries = vi.fn().mockResolvedValue({
      rows: [{ id: 'd1', retriable: true, providerMessageId: 'p', status: 'failed', at: NOW }],
      total: 1,
    });
    const page = await serviceWith({ deliveries }).deliveries({
      page: 1,
      limit: 20,
    } as NotificationDeliveriesQueryDto);
    expect(page.data[0]).toEqual({ id: 'd1', status: 'failed', at: NOW });
  });
});

describe('preferencesOf', () => {
  it('lets what always goes out through, and an optional one unless turned off', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const allows = preferencesOf({ notificationOptOut: { findUnique } } as unknown as Db);
    expect(await allows('u1', 'auth.reset-code', 'sms')).toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
    if (!choice) return;
    expect(await allows('u1', choice.key, choice.channels[0]!)).toBe(true);
    findUnique.mockResolvedValue({ userId: 'u1' });
    expect(await allows('u1', choice.key, choice.channels[0]!)).toBe(false);
  });
});

describe('PruneNotificationsHandler', () => {
  it('removes read notifications after 90 days and the log after 180', async () => {
    const prune = vi.fn().mockResolvedValue({ notifications: 1, deliveries: 2 });
    await new PruneNotificationsHandler(
      { prune } as unknown as INotificationsRepository,
      () => NOW,
    ).handle({}, { id: 'j', name: 'prune-notifications', attempt: 1 } as never);
    expect(prune).toHaveBeenCalledWith(
      new Date('2026-10-12T09:00:00Z'),
      new Date('2026-07-14T09:00:00Z'),
    );
  });
});
