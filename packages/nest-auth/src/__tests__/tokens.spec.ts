import { describe, expect, it } from 'vitest';
import { effectiveKeyPermissions, ungrantablePermissions } from '../api-key-grants';
import { RefreshTokens, type RefreshTokenRecord, type RefreshTokenStore } from '../refresh-tokens';

class MemoryStore implements RefreshTokenStore {
  rows: RefreshTokenRecord[] = [];
  insert(r: RefreshTokenRecord) {
    this.rows.push({ ...r });
    return Promise.resolve();
  }
  findByHash(h: string) {
    return Promise.resolve(this.rows.find((r) => r.tokenHash === h) ?? null);
  }
  markUsed(id: string, at: Date) {
    const r = this.rows.find((x) => x.id === id);
    if (!r || r.usedAt) return Promise.resolve(false);
    r.usedAt = at;
    return Promise.resolve(true);
  }
  revokeFamily(familyId: string, at: Date) {
    for (const r of this.rows) if (r.familyId === familyId) r.revokedAt = at;
    return Promise.resolve();
  }
}

const now = new Date('2026-12-14T00:00:00Z');

describe('RefreshTokens', () => {
  it('stores only the hash and rotates into the same family', async () => {
    const store = new MemoryStore();
    const tokens = new RefreshTokens(store);
    const first = await tokens.issue('u1', now);
    expect(store.rows[0]?.tokenHash).not.toBe(first.token);
    const next = await tokens.rotate(first.token, now);
    expect(next).toMatchObject({ ok: true, userId: 'u1', familyId: first.familyId });
    expect(next.ok && next.token).not.toBe(first.token);
  });
  it('revokes the family when a spent token is used again', async () => {
    const store = new MemoryStore();
    const tokens = new RefreshTokens(store);
    const first = await tokens.issue('u1', now);
    const second = await tokens.rotate(first.token, now);
    expect(await tokens.rotate(first.token, now)).toEqual({ ok: false, reason: 'reused' });
    expect(second.ok && (await tokens.rotate(second.token, now))).toEqual({
      ok: false,
      reason: 'revoked',
    });
  });
  it('lets only one of two racing refreshes win', async () => {
    const store = new MemoryStore();
    const tokens = new RefreshTokens(store);
    const first = await tokens.issue('u1', now);
    const results = await Promise.all([
      tokens.rotate(first.token, now),
      tokens.rotate(first.token, now),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
  it('refuses unknown and expired tokens', async () => {
    const store = new MemoryStore();
    const tokens = new RefreshTokens(store, { ttlDays: 1 });
    expect(await tokens.rotate('rt_nope', now)).toEqual({ ok: false, reason: 'invalid' });
    const t = await tokens.issue('u1', now);
    expect(await tokens.rotate(t.token, new Date(now.getTime() + 2 * 86_400_000))).toEqual({
      ok: false,
      reason: 'expired',
    });
  });
  it('signs out the whole family', async () => {
    const store = new MemoryStore();
    const tokens = new RefreshTokens(store);
    const t = await tokens.issue('u1', now);
    await tokens.revoke(t.token, now);
    expect(await tokens.rotate(t.token, now)).toEqual({ ok: false, reason: 'revoked' });
  });
});

describe('API key grants', () => {
  it('refuses what the maker does not hold and anything people-only', () => {
    expect(
      ungrantablePermissions(
        ['a:view', 'b:view', 'p:approve'],
        ['a:view', 'p:approve'],
        ['p:approve'],
      ),
    ).toEqual(['b:view', 'p:approve']);
    expect(ungrantablePermissions(['b:view'], [], [], true)).toEqual([]);
  });
  it('narrows a key to what its maker holds today', () => {
    expect(effectiveKeyPermissions(['a:view', 'b:view'], ['a:view'], [])).toEqual(['a:view']);
  });
});
