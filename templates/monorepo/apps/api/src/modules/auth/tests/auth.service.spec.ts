import { randomBytes, scryptSync } from 'node:crypto';
import { RefreshTokens } from '@rawasi/nest-auth';
import { hashPassword } from '@rawasi/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env';
import { AccessTokens } from '../access-tokens';
import { AuthService } from '../auth.service';
import type { IAuthRepository, SessionUser } from '../interfaces/auth.repository.interface';

const NOW = new Date('2026-12-14T09:00:00Z');
const env = { JWT_SECRET: 'x'.repeat(40), ACCESS_TOKEN_MINUTES: 15 } as Env;
const sessionUser: SessionUser = {
  id: 'u1',
  email: 'sara@example.com',
  name: 'Sara',
  locale: 'ar',
  isAdmin: false,
  role: { id: 'r', name: 'Sales' },
  permissions: ['users:view'],
};

describe('AuthService', () => {
  let hash: string;
  let repo: { [K in keyof IAuthRepository]: ReturnType<typeof vi.fn> };
  let tokens: AccessTokens;
  let service: AuthService;
  let now = NOW;

  beforeAll(async () => {
    hash = await hashPassword('right-password');
  });

  beforeEach(() => {
    now = NOW;
    const records = new Map<string, Record<string, unknown>>();
    repo = {
      findForLogin: vi.fn().mockResolvedValue({ id: 'u1', passwordHash: hash, isActive: true }),
      findSessionUser: vi.fn().mockResolvedValue(sessionUser),
      recordLogin: vi.fn(),
      insert: vi.fn((r: { tokenHash: string }) => void records.set(r.tokenHash, r)),
      findByHash: vi.fn((h: string) => records.get(h) ?? null),
      markUsed: vi.fn((id: string, at: Date) => {
        const r = [...records.values()].find((x) => x.id === id)!;
        if (r.usedAt) return false;
        r.usedAt = at;
        return true;
      }),
      revokeFamily: vi.fn(),
    };
    const clock = () => now;
    const r = repo as unknown as IAuthRepository;
    tokens = new AccessTokens(env, r, clock);
    service = new AuthService(r, tokens, new RefreshTokens(r), clock);
  });

  it('signs in and issues tokens the verifier accepts', async () => {
    const s = await service.login('sara@example.com', 'right-password');
    expect(s).toMatchObject({ expiresIn: 900, user: { permissions: ['users:view'] } });
    expect(repo.recordLogin).toHaveBeenCalledWith('u1', NOW, undefined);
    expect(await tokens.verify(s.accessToken)).toEqual({
      type: 'user',
      id: 'u1',
      userId: 'u1',
      permissions: ['users:view'],
      isAdmin: false,
    });
  });

  it('expires access tokens', async () => {
    const s = await service.login('sara@example.com', 'right-password');
    now = new Date(NOW.getTime() + 16 * 60_000);
    expect(await tokens.verify(s.accessToken)).toBeNull();
  });

  it('refuses a token for a person who is now off', async () => {
    const s = await service.login('sara@example.com', 'right-password');
    repo.findSessionUser.mockResolvedValue(null);
    expect(await tokens.verify(s.accessToken)).toBeNull();
  });

  it('refuses a token signed with another key', async () => {
    const other = new AccessTokens(
      { ...env, JWT_SECRET: 'y'.repeat(40) },
      repo as unknown as IAuthRepository,
      () => NOW,
    );
    expect(await tokens.verify(await other.sign('u1'))).toBeNull();
  });

  it('answers a wrong password, an unknown email and a deactivated person the same way', async () => {
    await expect(service.login('sara@example.com', 'wrong')).rejects.toMatchObject({ status: 401 });
    repo.findForLogin.mockResolvedValue(null);
    await expect(service.login('x@example.com', 'right-password')).rejects.toMatchObject({
      status: 401,
    });
    repo.findForLogin.mockResolvedValue({ id: 'u1', passwordHash: hash, isActive: false });
    await expect(service.login('sara@example.com', 'right-password')).rejects.toMatchObject({
      status: 401,
    });
  });

  it('re-hashes an old, cheaper password hash at sign-in', async () => {
    const salt = randomBytes(16);
    const key = scryptSync('right-password', salt, 32, { N: 2 ** 14, r: 8, p: 1 });
    const old = ['scrypt', 14, 8, 1, salt.toString('base64'), key.toString('base64')].join('$');
    repo.findForLogin.mockResolvedValue({ id: 'u1', passwordHash: old, isActive: true });
    await service.login('sara@example.com', 'right-password');
    expect(repo.recordLogin.mock.calls[0]![2]).toMatch(/^scrypt\$15\$/);
  });

  it('rotates refresh tokens and refuses a spent one', async () => {
    const s = await service.login('sara@example.com', 'right-password');
    const next = await service.refresh(s.refreshToken);
    expect(next.refreshToken).not.toBe(s.refreshToken);
    await expect(service.refresh(s.refreshToken)).rejects.toMatchObject({ status: 401 });
    expect(repo.revokeFamily).toHaveBeenCalled();
  });

  it('says who I am', async () => {
    expect(await service.me('u1')).toMatchObject({
      email: 'sara@example.com',
      role: { name: 'Sales' },
    });
    repo.findSessionUser.mockResolvedValue(null);
    await expect(service.me('u1')).rejects.toMatchObject({ status: 401 });
  });
});
