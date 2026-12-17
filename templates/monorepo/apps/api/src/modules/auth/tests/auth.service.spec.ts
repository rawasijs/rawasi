import { randomBytes, scryptSync } from 'node:crypto';
import { RefreshTokens } from '@rawasi/nest-auth';
import { hashPassword } from '@rawasi/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env';
import type { PrismaService } from '../../../database/prisma.service';
// rawasi:feature organizations
import type { IOrganizationsService } from '../../organizations/interfaces/organizations.service.interface';
// rawasi:end organizations
import { AccessTokens, sessionIdOf } from '../access-tokens';
import { AuthService } from '../auth.service';
import type { IAuthRepository, SessionUser } from '../interfaces/auth.repository.interface';
import type { ITwoFactorService } from '../interfaces/two-factor.service.interface';

const NOW = new Date('2026-12-14T09:00:00Z');
const env = { JWT_SECRET: 'x'.repeat(40), ACCESS_TOKEN_MINUTES: 15, SIGN_UP: 'open' } as Env;
const sessionUser: SessionUser = {
  id: 'u1',
  email: 'sara@example.com',
  name: 'Sara',
  mobile: null,
  locale: 'ar',
  isAdmin: false,
  twoFactor: false,
  staffRole: { id: 'r', name: 'Support' },
  permissions: ['users:view', 'members:view'],
};
// rawasi:feature organizations
const membership = (isOwner: boolean, permissions: string[]) => ({
  organization: { id: 'o1', name: 'Acme', isActive: true },
  role: { id: 'or1', name: isOwner ? 'Owner' : 'Clerk', isOwner, permissions },
});
// rawasi:end organizations
const login = { email: 'sara@example.com', password: 'right-password' };

describe('AuthService', () => {
  let hash: string;
  let repo: { [K in keyof IAuthRepository]: ReturnType<typeof vi.fn> };
  let twoFactor: { [K in keyof ITwoFactorService]: ReturnType<typeof vi.fn> };
  // rawasi:feature organizations
  let organizations: { create: ReturnType<typeof vi.fn> };
  // rawasi:end organizations
  let signUpEnv: Env;
  let tokens: AccessTokens;
  let service: AuthService;
  let now = NOW;

  beforeAll(async () => {
    hash = await hashPassword('right-password');
  });

  beforeEach(() => {
    now = NOW;
    const records = new Map<string, Record<string, unknown>>();
    const sessions = new Set<string>();
    repo = {
      findForLogin: vi
        .fn()
        .mockResolvedValue({ id: 'u1', passwordHash: hash, isActive: true, twoFactor: false }),
      // The user, while the session asked about is open.
      findSessionUser: vi.fn((_id: string, sessionId?: string) =>
        !sessionId || sessions.has(sessionId) ? sessionUser : null,
      ),
      recordLogin: vi.fn(),
      // rawasi:feature organizations
      findMemberships: vi.fn().mockResolvedValue([]),
      // rawasi:end organizations
      emailTaken: vi.fn().mockResolvedValue(false),
      mobileTaken: vi.fn().mockResolvedValue(false),
      createAccount: vi.fn().mockResolvedValue({ id: 'u1' }),
      createSession: vi.fn((s: { id: string }) => void sessions.add(s.id)),
      touchSession: vi.fn((id: string) => sessions.has(id)),
      findSessions: vi.fn(),
      ownsSession: vi.fn().mockResolvedValue(true),
      endSessions: vi.fn(),
      findContact: vi.fn(),
      findPasswordHash: vi.fn(),
      setPassword: vi.fn(),
      findTwoFactor: vi.fn(),
      saveTotpSecret: vi.fn(),
      enableTwoFactor: vi.fn(),
      disableTwoFactor: vi.fn(),
      useTotpStep: vi.fn(),
      replaceRecoveryCodes: vi.fn(),
      useRecoveryCode: vi.fn(),
      insert: vi.fn((r: { tokenHash: string }) => void records.set(r.tokenHash, r)),
      findByHash: vi.fn((h: string) => records.get(h) ?? null),
      markUsed: vi.fn((id: string, at: Date) => {
        const r = [...records.values()].find((x) => x.id === id)!;
        if (r.usedAt) return false;
        r.usedAt = at;
        return true;
      }),
      revokeFamily: vi.fn((familyId: string) => void sessions.delete(familyId)),
    };
    twoFactor = { setup: vi.fn(), enable: vi.fn(), disable: vi.fn(), check: vi.fn() };
    // rawasi:feature organizations
    organizations = { create: vi.fn().mockResolvedValue({ id: 'o1', ownerRoleId: 'or1' }) };
    // rawasi:end organizations
    signUpEnv = { ...env };
    const clock = () => now;
    const r = repo as unknown as IAuthRepository;
    const prisma = { $transaction: (fn: (tx: unknown) => unknown) => fn('tx') };
    tokens = new AccessTokens(env, r, clock);
    service = new AuthService(
      r,
      tokens,
      new RefreshTokens(r),
      twoFactor as unknown as ITwoFactorService,
      // rawasi:feature organizations
      organizations as unknown as IOrganizationsService,
      // rawasi:end organizations
      prisma as unknown as PrismaService,
      signUpEnv,
      clock,
    );
  });

  it('signs in: a session for this device, and tokens the verifier accepts', async () => {
    const s = await service.login({ ...login, device: 'Chrome · Windows' });
    expect(s).toMatchObject({
      expiresIn: 900,
      user: { permissions: ['users:view', 'members:view'] },
    });
    expect(repo.recordLogin).toHaveBeenCalledWith('u1', NOW, undefined);
    const session = repo.createSession.mock.calls[0]![0] as { id: string; device: string };
    expect(session).toMatchObject({ userId: 'u1', device: 'Chrome · Windows', createdAt: NOW });
    const principal = await tokens.verify(s.accessToken);
    expect(principal).toEqual({
      type: 'user',
      id: 'u1',
      userId: 'u1',
      permissions: ['users:view', 'members:view'],
      isAdmin: false,
      claims: { sessionId: session.id },
    });
    expect(sessionIdOf(principal!)).toBe(session.id);
  });

  it('refuses an access token once its session has ended', async () => {
    const s = await service.login(login);
    const { id } = repo.createSession.mock.calls[0]![0] as { id: string };
    await service.endSession('u1', id);
    expect(repo.revokeFamily).toHaveBeenCalledWith(id, NOW);
    expect(await tokens.verify(s.accessToken)).toBeNull();
  });

  it('expires access tokens', async () => {
    const s = await service.login(login);
    now = new Date(NOW.getTime() + 16 * 60_000);
    expect(await tokens.verify(s.accessToken)).toBeNull();
  });

  it('refuses a token for a person who is now off', async () => {
    const s = await service.login(login);
    repo.findSessionUser.mockResolvedValue(null);
    expect(await tokens.verify(s.accessToken)).toBeNull();
  });

  it('refuses a token signed with another key, or without a session', async () => {
    const other = new AccessTokens(
      { ...env, JWT_SECRET: 'y'.repeat(40) },
      repo as unknown as IAuthRepository,
      () => NOW,
    );
    expect(await tokens.verify(await other.sign('u1', 's1'))).toBeNull();
    const { SignJWT } = await import('jose');
    const noSession = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u1')
      .setIssuer('app')
      .setExpirationTime(Math.floor(NOW.getTime() / 1000) + 60)
      .sign(new TextEncoder().encode(env.JWT_SECRET));
    expect(await tokens.verify(noSession)).toBeNull();
  });

  it('answers a wrong password, an unknown email and a deactivated person the same way', async () => {
    await expect(service.login({ ...login, password: 'wrong' })).rejects.toMatchObject({
      status: 401,
    });
    repo.findForLogin.mockResolvedValue(null);
    await expect(service.login({ ...login, email: 'x@example.com' })).rejects.toMatchObject({
      status: 401,
    });
    repo.findForLogin.mockResolvedValue({
      id: 'u1',
      passwordHash: hash,
      isActive: false,
      twoFactor: false,
    });
    await expect(service.login(login)).rejects.toMatchObject({ status: 401 });
    expect(repo.createSession).not.toHaveBeenCalled();
  });

  it('asks for the authenticator code after the password, and checks it', async () => {
    repo.findForLogin.mockResolvedValue({
      id: 'u1',
      passwordHash: hash,
      isActive: true,
      twoFactor: true,
    });
    await expect(service.login(login)).rejects.toMatchObject({
      response: { errors: [{ code: 'MFA_REQUIRED' }] },
    });
    twoFactor.check.mockResolvedValue(false);
    await expect(service.login({ ...login, code: '123456' })).rejects.toMatchObject({
      response: { errors: [{ code: 'MFA_INVALID' }] },
    });
    expect(repo.createSession).not.toHaveBeenCalled();
    twoFactor.check.mockResolvedValue(true);
    await service.login({ ...login, code: '123456' });
    expect(twoFactor.check).toHaveBeenLastCalledWith('u1', '123456');
    expect(repo.createSession).toHaveBeenCalledOnce();
  });

  it('never asks a wrong password for a code', async () => {
    repo.findForLogin.mockResolvedValue({
      id: 'u1',
      passwordHash: hash,
      isActive: true,
      twoFactor: true,
    });
    await expect(service.login({ ...login, password: 'wrong' })).rejects.toMatchObject({
      response: { errors: [{ code: 'INVALID_CREDENTIALS' }] },
    });
    expect(twoFactor.check).not.toHaveBeenCalled();
  });

  it('re-hashes an old, cheaper password hash at sign-in', async () => {
    const salt = randomBytes(16);
    const key = scryptSync('right-password', salt, 32, { N: 2 ** 14, r: 8, p: 1 });
    const old = ['scrypt', 14, 8, 1, salt.toString('base64'), key.toString('base64')].join('$');
    repo.findForLogin.mockResolvedValue({
      id: 'u1',
      passwordHash: old,
      isActive: true,
      twoFactor: false,
    });
    await service.login(login);
    expect(repo.recordLogin.mock.calls[0]![2]).toMatch(/^scrypt\$15\$/);
  });

  it('rotates refresh tokens, moves the session on, and refuses a spent one', async () => {
    const s = await service.login(login);
    const { id } = repo.createSession.mock.calls[0]![0] as { id: string };
    now = new Date(NOW.getTime() + 60_000);
    const next = await service.refresh(s.refreshToken);
    expect(next.refreshToken).not.toBe(s.refreshToken);
    expect(repo.touchSession).toHaveBeenCalledWith(id, now, next.refreshExpiresAt);
    await expect(service.refresh(s.refreshToken)).rejects.toMatchObject({ status: 401 });
    expect(repo.revokeFamily).toHaveBeenCalled();
  });

  it('refuses a refresh for a session ended elsewhere', async () => {
    const s = await service.login(login);
    repo.touchSession.mockResolvedValue(false);
    await expect(service.refresh(s.refreshToken)).rejects.toMatchObject({ status: 401 });
  });

  it('lists my devices, marking this one', async () => {
    const at = new Date('2026-12-13T09:00:00Z');
    repo.findSessions.mockResolvedValue({
      rows: [
        { id: 's1', device: 'Chrome', createdAt: at, lastUsedAt: at },
        { id: 's2', device: null, createdAt: at, lastUsedAt: at },
      ],
      total: 2,
    });
    const page = await service.sessions('u1', 's2', { page: 2, limit: 2 });
    expect(repo.findSessions).toHaveBeenCalledWith('u1', NOW, { skip: 2, take: 2 });
    expect(page.data.map((d) => d.current)).toEqual([false, true]);
    expect(page.meta).toMatchObject({ total: 2, page: 2 });
  });

  it('refuses to end a session that is not mine, and ends my others but this one', async () => {
    repo.ownsSession.mockResolvedValue(false);
    await expect(service.endSession('u1', 's9')).rejects.toMatchObject({ status: 404 });
    expect(repo.revokeFamily).not.toHaveBeenCalled();
    await service.endOtherSessions('u1', 's2');
    expect(repo.endSessions).toHaveBeenCalledWith('u1', NOW, 's2');
  });

  it('says who I am', async () => {
    expect(await service.me('u1')).toMatchObject({
      email: 'sara@example.com',
      twoFactor: false,
      staffRole: { name: 'Support' },
      // rawasi:feature organizations
      organizations: [],
      // rawasi:end organizations
    });
    repo.findSessionUser.mockResolvedValue(null);
    await expect(service.me('u1')).rejects.toMatchObject({ status: 401 });
  });

  // rawasi:feature organizations
  it('lists my organizations, with what I may do in each', async () => {
    repo.findMemberships.mockResolvedValue([
      membership(false, ['teams:view', 'organizations:view']),
    ]);
    const me = await service.me('u1');
    // The role's organization keys, and the staff role's (they count everywhere); never a
    // platform key a role in an organization was given.
    expect(me.organizations).toEqual([
      {
        id: 'o1',
        name: 'Acme',
        isActive: true,
        role: { id: 'or1', name: 'Clerk', isOwner: false },
        permissions: ['members:view', 'teams:view'],
      },
    ]);
    repo.findMemberships.mockResolvedValue([membership(true, [])]);
    expect((await service.me('u1')).organizations[0]!.permissions).toContain('roles:delete');
  });
  // rawasi:end organizations

  it('signs up: an account (and its organization) in one write, then signed in', async () => {
    const s = await service.signUp({
      email: 'noura@example.com',
      name: 'Noura',
      password: 'a-long-passphrase',
      // rawasi:feature organizations
      organizationName: 'Noura Trading',
      // rawasi:end organizations
      device: 'Safari · iPhone',
    });
    expect(repo.createAccount).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'noura@example.com', name: 'Noura', locale: 'ar' }),
      'tx',
    );
    // rawasi:feature organizations
    expect(organizations.create).toHaveBeenCalledWith(
      { name: 'Noura Trading', locale: 'ar' },
      'u1',
      'tx',
    );
    // rawasi:end organizations
    expect(repo.createSession.mock.calls[0]![0]).toMatchObject({ device: 'Safari · iPhone' });
    expect(s.accessToken).toBeTruthy();
  });

  it('refuses signing up while it is closed, and a taken email or mobile', async () => {
    const body = {
      email: 'noura@example.com',
      name: 'Noura',
      password: 'a-long-passphrase',
      // rawasi:feature organizations
      organizationName: 'Noura Trading',
      // rawasi:end organizations
      mobile: '+966551234567',
    };
    repo.emailTaken.mockResolvedValueOnce(true);
    await expect(service.signUp(body)).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'USER_EMAIL_TAKEN' }] },
    });
    repo.mobileTaken.mockResolvedValueOnce(true);
    await expect(service.signUp(body)).rejects.toMatchObject({
      response: { errors: [{ code: 'USER_MOBILE_TAKEN' }] },
    });
    expect(service.signUpStatus()).toEqual({ open: true });
    signUpEnv.SIGN_UP = 'closed';
    expect(service.signUpStatus()).toEqual({ open: false });
    await expect(service.signUp(body)).rejects.toMatchObject({
      status: 403,
      response: { errors: [{ code: 'SIGN_UP_CLOSED' }] },
    });
    expect(repo.createAccount).not.toHaveBeenCalled();
  });

  it('signs out: the family (and its session) ends', async () => {
    const s = await service.login(login);
    await service.logout(s.refreshToken);
    expect(repo.revokeFamily).toHaveBeenCalledOnce();
  });
});
