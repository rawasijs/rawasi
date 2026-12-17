import type { Principal } from '@rawasi/nest-auth';
import type { OrganizationContext } from '@rawasi/nest-organizations';
import type { Notifier } from '@rawasi/notify';
import { hashToken, verifyPassword } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ORGANIZATION_KEYS } from '../../../common/permissions';
import type { PlanLimits } from '../../../common/plan-limits';
import type { Env } from '../../../config/env';
import type { PrismaService } from '../../../database/prisma.service';
import type {
  IInvitationsRepository,
  InvitationRow,
} from '../interfaces/invitations.repository.interface';
import { INVITATION_DAYS, InvitationsService } from '../invitations.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const env = { APP_NAME: 'Acme', APP_URL: 'https://app.example.com/' } as Env;
const ORG = 'o1';
const row = (over: Partial<InvitationRow> = {}): InvitationRow => ({
  id: 'i1',
  organizationId: ORG,
  organization: { id: ORG, name: 'Acme Trading' },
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
const me = { type: 'user', id: 'sara', userId: 'sara' } as Principal;
/** Sara is an owner there: she holds every key. */
const owner: OrganizationContext = {
  id: ORG,
  roleId: 'owner-role',
  isOwner: true,
  permissions: ORGANIZATION_KEYS,
};
/** A clerk who may invite, holding only a few keys. */
const clerk: OrganizationContext = {
  id: ORG,
  roleId: 'clerk-role',
  isOwner: false,
  permissions: ['members:view', 'members:create'],
};
const memberRole = { id: 'member-role', isOwner: false, permissions: ['members:view'] };
const ownerRole = { id: 'owner-role', isOwner: true, permissions: [] };

describe('InvitationsService', () => {
  let invitations: { [K in keyof IInvitationsRepository]: ReturnType<typeof vi.fn> };
  let limits: { limitOf: ReturnType<typeof vi.fn> };
  let notifier: { notify: ReturnType<typeof vi.fn> };
  let service: InvitationsService;
  const tx = { tx: true };

  /** The link the last email carried. */
  const lastEmail = () => notifier.notify.mock.calls.at(-1)![0] as { vars: Record<string, string> };
  const lastLink = () => lastEmail().vars.link!;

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
      seats: vi.fn().mockResolvedValue(2),
      findRole: vi.fn().mockResolvedValue(memberRole),
      defaultRole: vi.fn().mockResolvedValue(memberRole),
      findAccount: vi.fn().mockResolvedValue(null),
      isMember: vi.fn().mockResolvedValue(false),
      mobileTaken: vi.fn().mockResolvedValue(false),
      createAccount: vi.fn().mockResolvedValue({ id: 'reem' }),
      addMembership: vi.fn(),
    };
    limits = { limitOf: vi.fn().mockResolvedValue(null) };
    notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new InvitationsService(
      invitations as unknown as IInvitationsRepository,
      notifier as unknown as Notifier,
      prisma,
      env,
      () => NOW,
      limits as unknown as PlanLimits,
    );
  });

  it('invites: only the token’s hash is kept, the link names the organization, marked sent', async () => {
    const out = await service.invite(owner, me, {
      email: 'reem@example.com',
      roleId: 'member-role',
    });
    const saved = invitations.upsert.mock.calls[0]![0] as { tokenHash: string; expiresAt: Date };
    const token = /#(inv_\w+)$/.exec(lastLink())![1]!;
    expect(lastLink()).toBe(`https://app.example.com/invite#${token}`);
    expect(saved).toMatchObject({
      organizationId: ORG,
      email: 'reem@example.com',
      roleId: 'member-role',
      locale: 'ar',
      invitedById: 'sara',
      tokenHash: hashToken(token),
      expiresAt: new Date(NOW.getTime() + INVITATION_DAYS * 86_400_000),
    });
    expect(lastEmail().vars).toMatchObject({ organization: 'Acme Trading', inviter: 'Sara' });
    expect(invitations.markSent).toHaveBeenCalledWith('i1', NOW);
    expect(out).toMatchObject({ id: 'i1', expired: false, sentAt: NOW });
  });

  it('leaves an invitation unsent when the email does not go out', async () => {
    notifier.notify.mockResolvedValueOnce([{ status: 'failed' }]);
    const out = await service.invite(owner, me, { email: 'reem@example.com' });
    expect(invitations.markSent).not.toHaveBeenCalled();
    expect(out.sentAt).toBeNull();
  });

  it('refuses a role of another organization and someone who is a member already', async () => {
    invitations.findRole.mockResolvedValueOnce(null);
    await expect(
      service.invite(owner, me, { email: 'reem@example.com', roleId: 'elsewhere' }),
    ).rejects.toMatchObject({ status: 400 });
    invitations.findAccount.mockResolvedValueOnce({ id: 'reem' });
    invitations.isMember.mockResolvedValueOnce(true);
    await expect(service.invite(owner, me, { email: 'reem@example.com' })).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'ORGANIZATION_ALREADY_MEMBER' }] },
    });
    expect(invitations.upsert).not.toHaveBeenCalled();
  });

  it('lets only an owner invite an owner, and nobody give more than they hold', async () => {
    invitations.findRole.mockResolvedValueOnce(ownerRole);
    await expect(
      service.invite(clerk, me, { email: 'reem@example.com', roleId: 'owner-role' }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'ORGANIZATION_OWNER_ONLY' }] } });
    invitations.findRole.mockResolvedValueOnce({ ...memberRole, permissions: ['roles:delete'] });
    await expect(
      service.invite(clerk, me, { email: 'reem@example.com', roleId: 'member-role' }),
    ).rejects.toMatchObject({
      status: 403,
      response: { errors: [{ code: 'ORGANIZATION_KEYS_NOT_HELD' }] },
    });
    // What the clerk holds, they may give.
    await service.invite(clerk, me, { email: 'reem@example.com', roleId: 'member-role' });
    expect(invitations.upsert).toHaveBeenCalledOnce();
  });

  it('keeps to the plan’s members, counting the invitations still open', async () => {
    limits.limitOf.mockResolvedValue(3);
    invitations.seats.mockResolvedValue(3);
    await expect(service.invite(owner, me, { email: 'reem@example.com' })).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'ORGANIZATION_MEMBER_LIMIT', meta: { limit: 3 } }] },
    });
    expect(limits.limitOf).toHaveBeenCalledWith(ORG, 'members');
    expect(invitations.seats).toHaveBeenCalledWith(ORG, NOW, 'reem@example.com');
    invitations.seats.mockResolvedValue(2);
    await service.invite(owner, me, { email: 'reem@example.com' });
    expect(invitations.upsert).toHaveBeenCalledOnce();
  });

  it('resends with a new link the old one stops matching, but not to a member', async () => {
    await service.resend(owner, me, 'i1');
    const renewed = invitations.renew.mock.calls[0]![1] as { tokenHash: string };
    expect(renewed.tokenHash).toBe(hashToken(/#(inv_\w+)$/.exec(lastLink())![1]!));
    invitations.findAccount.mockResolvedValueOnce({ id: 'reem' });
    invitations.isMember.mockResolvedValueOnce(true);
    await expect(service.resend(owner, me, 'i1')).rejects.toMatchObject({ status: 409 });
    invitations.findById.mockResolvedValueOnce(null);
    await expect(service.resend(owner, me, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  it('cancels inside the organization only', async () => {
    await service.cancel(ORG, 'i1');
    expect(invitations.delete).toHaveBeenCalledWith(ORG, 'i1');
    invitations.delete.mockResolvedValueOnce(false);
    await expect(service.cancel(ORG, 'i1')).rejects.toMatchObject({ status: 404 });
  });

  it('previews a working link: the organization, and whether the email signs in already', async () => {
    expect(await service.preview('inv_abcdefghij')).toEqual({
      email: 'reem@example.com',
      organization: { id: ORG, name: 'Acme Trading' },
      expiresAt: row().expiresAt,
      hasAccount: false,
    });
    expect(invitations.findUsable).toHaveBeenCalledWith(hashToken('inv_abcdefghij'), NOW);
    invitations.findAccount.mockResolvedValueOnce({ id: 'reem' });
    expect((await service.preview('inv_abcdefghij')).hasAccount).toBe(true);
    invitations.findUsable.mockResolvedValueOnce(null);
    await expect(service.preview('inv_wrong_one')).rejects.toMatchObject({
      status: 404,
      response: { errors: [{ code: 'INVITATION_INVALID' }] },
    });
  });

  it('accepts for someone new: their account with a hashed password, then the membership', async () => {
    const out = await service.accept({
      token: 'inv_abcdefghij',
      name: 'Reem',
      password: 'a-long-passphrase',
      mobile: '+966551234567',
    });
    expect(invitations.consume).toHaveBeenCalledWith('i1', hashToken('inv_abcdefghij'), tx);
    const account = invitations.createAccount.mock.calls[0]![0] as { passwordHash: string };
    expect(account).toMatchObject({ email: 'reem@example.com', name: 'Reem', locale: 'ar' });
    expect(await verifyPassword('a-long-passphrase', account.passwordHash)).toBe(true);
    // No role named: the organization's default.
    expect(invitations.addMembership).toHaveBeenCalledWith(ORG, 'reem', 'member-role', tx);
    expect(out).toEqual({
      email: 'reem@example.com',
      organization: { id: ORG, name: 'Acme Trading' },
      newAccount: true,
    });
  });

  it('accepts for someone who signs in already: the token alone joins them', async () => {
    invitations.findAccount.mockResolvedValue({ id: 'reem' });
    invitations.findUsable.mockResolvedValueOnce(row({ roleId: 'manager-role' }));
    const out = await service.accept({ token: 'inv_abcdefghij' });
    expect(invitations.createAccount).not.toHaveBeenCalled();
    expect(invitations.addMembership).toHaveBeenCalledWith(ORG, 'reem', 'manager-role', tx);
    expect(out.newAccount).toBe(false);
    // Already a member by now: the invitation is spent and nothing more is added.
    invitations.isMember.mockResolvedValueOnce(true);
    await service.accept({ token: 'inv_abcdefghij' });
    expect(invitations.addMembership).toHaveBeenCalledOnce();
  });

  it('asks someone new for a name and a password, and refuses a mobile in use', async () => {
    await expect(
      service.accept({ token: 'inv_abcdefghij', password: 'x'.repeat(12) }),
    ).rejects.toMatchObject({
      status: 400,
      response: { errors: [{ code: 'VALIDATION_ERROR', field: 'name' }] },
    });
    await expect(service.accept({ token: 'inv_abcdefghij', name: 'Reem' })).rejects.toMatchObject({
      response: { errors: [{ field: 'password' }] },
    });
    invitations.mobileTaken.mockResolvedValueOnce(true);
    await expect(
      service.accept({
        token: 'inv_abcdefghij',
        name: 'Reem',
        password: 'a-long-passphrase',
        mobile: '+966551234567',
      }),
    ).rejects.toMatchObject({ status: 409, response: { errors: [{ code: 'USER_MOBILE_TAKEN' }] } });
    expect(invitations.consume).not.toHaveBeenCalled();
  });

  it('lets only one of two requests with one link join', async () => {
    invitations.consume.mockResolvedValueOnce(false);
    await expect(
      service.accept({ token: 'inv_abcdefghij', name: 'Reem', password: 'a-long-passphrase' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(invitations.createAccount).not.toHaveBeenCalled();
  });
});
