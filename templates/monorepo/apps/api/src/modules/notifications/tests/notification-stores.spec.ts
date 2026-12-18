import { describe, expect, it, vi } from 'vitest';
import { NotifyError, type PushSender } from '@rawasi/notify';
import type { Db } from '../../../database/prisma.service';
import { PrismaInAppNotifications } from '../notification-stores';

function dbWith(tokens: string[]) {
  return {
    notification: { create: vi.fn().mockResolvedValue({ id: 'n1' }) },
    pushDevice: {
      findMany: vi.fn().mockResolvedValue(tokens.map((token) => ({ token }))),
      deleteMany: vi.fn(),
    },
  };
}
const message = { userId: 'u1', templateKey: 'x', title: 'T', body: 'B', link: '/subscription' };

describe('PrismaInAppNotifications', () => {
  it('keeps the notification for the bell and pushes it to each of the person’s phones', async () => {
    const db = dbWith(['ExponentPushToken[a]', 'ExponentPushToken[b]']);
    const push = { provider: 'test', send: vi.fn().mockResolvedValue({}) };
    const out = await new PrismaInAppNotifications(db as unknown as Db, push).create(message);
    expect(out).toEqual({ providerMessageId: 'n1' });
    expect(push.send).toHaveBeenCalledTimes(2);
    expect(push.send).toHaveBeenCalledWith({
      tokens: ['ExponentPushToken[a]'],
      title: 'T',
      body: 'B',
      data: { link: '/subscription' },
    });
  });

  it('forgets a phone Expo says is gone, and never fails the bell for a push', async () => {
    const db = dbWith(['ExponentPushToken[gone]', 'ExponentPushToken[down]']);
    const push: PushSender = {
      provider: 'test',
      send: vi
        .fn<PushSender['send']>()
        .mockRejectedValueOnce(new NotifyError('expo', 'DeviceNotRegistered', false))
        .mockRejectedValueOnce(new NotifyError('expo', 'unreachable', true)),
    };
    await expect(
      new PrismaInAppNotifications(db as unknown as Db, push).create(message),
    ).resolves.toEqual({ providerMessageId: 'n1' });
    expect(db.pushDevice.deleteMany).toHaveBeenCalledTimes(1);
    expect(db.pushDevice.deleteMany).toHaveBeenCalledWith({
      where: { token: 'ExponentPushToken[gone]' },
    });
  });

  it('pushes nothing without a sender', async () => {
    const db = dbWith(['ExponentPushToken[a]']);
    await new PrismaInAppNotifications(db as unknown as Db).create(message);
    expect(db.pushDevice.findMany).not.toHaveBeenCalled();
  });
});
