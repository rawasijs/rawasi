import type { Notifier } from '@rawasi/notify';
import { hashToken, verifyPassword } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env';
import type { PrismaService } from '../../../database/prisma.service';
import type { IUsersRepository } from '../../users/interfaces/users.repository.interface';
import type {
  IInvitationsRepository,
  InvitationRow,
} from '../interfaces/invitations.repository.interface';
import { INVITATION_DAYS, InvitationsService } from '../invitations.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const env = { APP_NAME: 'Acme', APP_URL: 'https://app.example.com/' } as Env;
const row = (over: Partial<InvitationRow> = {}): InvitationRow => ({
  id: 'i1',
  email: 'reem@example.com',
  locale: 'ar',
  roleId: null,
  role: null,
  invitedBy: { id: 'admin', name: 'Sara' },
  sentAt: null,
  expiresAt: new Date(NOW.getTime() + INVITATION_DAYS * 86_400_000),
  createdAt: NOW,
  ...over,
});

describe('InvitationsService', () => {
  let invitations: { [K in keyof IInvitationsRepository]: ReturnType<typeof vi.fn> };
  let users: { [K in keyof IUsersRepository]: ReturnType<typeof vi.fn> };
  let notifier: { notify: ReturnType<typeof vi.fn> };
  let service: InvitationsService;
  const tx = { tx: true };

  /** The link the last email carried. */
  const lastLink = () =>
    (notifier.notify.mock.calls.at(-1)![0] as { vars: { link: string } }).vars.link;

  beforeEach(() => {
    invitations = {
      findPage: vi.fn(),
      findById: vi.fn().mockResolvedValue(row()),
      findUsable: vi.fn().mockResolvedValue(row()),
      upsert: vi.fn().mockResolvedValue(row()),
      renew: vi.fn().mockResolvedValue(row()),
      markSent: vi.fn().mockResolvedValue(row({ sentAt: NOW })),
      delete: vi.fn().mockResolvedValue(true),
      consume: vi.fn().mockResolvedValue(true),
    };
    users = {
      emailTaken: vi.fn().mockResolvedValue(false),
      mobileTaken: vi.fn().mockResolvedValue(false),
      roleExists: vi.fn().mockResolvedValue(true),
      defaultRoleId: vi.fn().mockResolvedValue('default-role'),
      create: vi.fn(),
    } as unknown as typeof users;
    notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new InvitationsService(
      invitations as unknown as IInvitationsRepository,
      users as unknown as IUsersRepository,
      notifier as unknown as Notifier,
      prisma,
      env,
      () => NOW,
    );
  });

  it('invites: only the token’s hash is kept, the link goes by email, and it is marked sent', async () => {
    const out = await service.invite({ email: 'reem@example.com', roleId: 'r1' }, 'admin');
    const saved = invitations.upsert.mock.calls[0]![0] as { tokenHash: string; expiresAt: Date };
    const token = /#(inv_\w+)$/.exec(lastLink())![1]!;
    expect(lastLink()).toBe(`https://app.example.com/invite#${token}`);
    expect(saved).toMatchObject({
      email: 'reem@example.com',
      roleId: 'r1',
      locale: 'ar',
      invitedById: 'admin',
      tokenHash: hashToken(token),
      expiresAt: new Date(NOW.getTime() + INVITATION_DAYS * 86_400_000),
    });
    expect(notifier.notify.mock.calls[0]![0]).toMatchObject({
      templateKey: 'users.invitation',
      recipient: { email: 'reem@example.com', locale: 'ar' },
      vars: { app: 'Acme', inviter: 'Sara' },
      channels: ['email'],
    });
    expect(invitations.markSent).toHaveBeenCalledWith('i1', NOW);
    expect(out).toMatchObject({ sentAt: NOW, expired: false });
  });

  it('keeps an email that could not be sent as not sent', async () => {
    notifier.notify.mockResolvedValue([{ status: 'failed', reason: 'refused' }]);
    const out = await service.invite({ email: 'reem@example.com' }, 'admin');
    expect(invitations.markSent).not.toHaveBeenCalled();
    expect(out.sentAt).toBeNull();
  });

  it('refuses someone who signs in already, and an unknown role', async () => {
    users.emailTaken.mockResolvedValue(true);
    await expect(service.invite({ email: 'x@example.com' }, 'admin')).rejects.toMatchObject({
      status: 409,
    });
    await expect(service.resend('i1', 'admin')).rejects.toMatchObject({ status: 409 });
    users.emailTaken.mockResolvedValue(false);
    users.roleExists.mockResolvedValue(false);
    await expect(
      service.invite({ email: 'x@example.com', roleId: 'r9' }, 'admin'),
    ).rejects.toMatchObject({ status: 400 });
    expect(invitations.upsert).not.toHaveBeenCalled();
  });

  it('resends with a new link, and cancels; both 404 an unknown invitation', async () => {
    await service.resend('i1', 'admin');
    const renewed = invitations.renew.mock.calls[0]![1] as { tokenHash: string };
    expect(renewed.tokenHash).toBe(hashToken(/#(inv_\w+)$/.exec(lastLink())![1]!));
    await service.cancel('i1');
    invitations.findById.mockResolvedValue(null);
    invitations.delete.mockResolvedValue(false);
    await expect(service.resend('i9', 'admin')).rejects.toMatchObject({ status: 404 });
    await expect(service.cancel('i9')).rejects.toMatchObject({ status: 404 });
  });

  it('previews and accepts a working link: the person is added with the invitation’s role', async () => {
    invitations.findUsable.mockResolvedValue(row({ roleId: 'r1', locale: 'en' }));
    expect(await service.preview('inv_token')).toMatchObject({ email: 'reem@example.com' });
    expect(invitations.findUsable).toHaveBeenCalledWith(hashToken('inv_token'), NOW);
    expect(
      await service.accept({ token: 'inv_token', name: 'Reem', password: 'a-long-passphrase' }),
    ).toEqual({ email: 'reem@example.com' });
    expect(invitations.consume).toHaveBeenCalledWith('i1', hashToken('inv_token'), tx);
    const created = users.create.mock.calls[0]![0] as { passwordHash: string };
    expect(created).toMatchObject({
      email: 'reem@example.com',
      name: 'Reem',
      roleId: 'r1',
      locale: 'en',
      mobile: null,
    });
    expect(await verifyPassword('a-long-passphrase', created.passwordHash)).toBe(true);
    expect(users.create.mock.calls[0]![1]).toBe(tx);
  });

  it('gives the default role when the invitation names none', async () => {
    await service.accept({ token: 'inv_token', name: 'Reem', password: 'a-long-passphrase' });
    expect(users.create.mock.calls[0]![0]).toMatchObject({ roleId: 'default-role' });
  });

  it('refuses a dead link, a link used by a racing request, and a taken mobile', async () => {
    invitations.findUsable.mockResolvedValueOnce(null);
    await expect(service.preview('inv_dead')).rejects.toMatchObject({
      status: 404,
      response: { errors: [{ code: 'INVITATION_INVALID' }] },
    });
    invitations.consume.mockResolvedValueOnce(false);
    await expect(
      service.accept({ token: 'inv_token', name: 'Reem', password: 'a-long-passphrase' }),
    ).rejects.toMatchObject({ status: 404 });
    users.mobileTaken.mockResolvedValue(true);
    await expect(
      service.accept({
        token: 'inv_token',
        name: 'Reem',
        password: 'a-long-passphrase',
        mobile: '+966551234567',
      }),
    ).rejects.toMatchObject({ status: 409, response: { errors: [{ code: 'USER_MOBILE_TAKEN' }] } });
    expect(users.create).not.toHaveBeenCalled();
  });

  it('lists with paging and says which have expired', async () => {
    invitations.findPage.mockResolvedValue({
      rows: [row(), row({ id: 'i2', expiresAt: NOW })],
      total: 2,
    });
    const page = await service.list({ page: 1, limit: 20, search: 'reem' });
    expect(invitations.findPage).toHaveBeenCalledWith({ search: 'reem', skip: 0, take: 20 });
    expect(page.data.map((i) => i.expired)).toEqual([false, true]);
  });
});
