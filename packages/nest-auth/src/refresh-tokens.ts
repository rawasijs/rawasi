import { randomUUID } from 'node:crypto';
import { generateToken, hashToken } from '@rawasi/server';

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  /** Every token rotated from one sign-in shares a family; reuse revokes the whole family. */
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

/** The persistence a project implements (a `refresh_tokens` table, or Redis). */
export interface RefreshTokenStore {
  insert(record: RefreshTokenRecord): Promise<void>;
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /**
   * Marks the token used, only if it is not used yet, and returns whether this call did it
   * (`UPDATE … SET used_at = $1 WHERE id = $2 AND used_at IS NULL`). Two requests racing with
   * the same token: one wins, the other is treated as reuse.
   */
  markUsed(id: string, usedAt: Date): Promise<boolean>;
  revokeFamily(familyId: string, revokedAt: Date): Promise<void>;
}

export type RotateResult =
  | { ok: true; userId: string; familyId: string; token: string; expiresAt: Date }
  | { ok: false; reason: 'invalid' | 'expired' | 'revoked' | 'reused' };

export interface RefreshTokenOptions {
  /** Token prefix (default `rt`). */
  prefix?: string;
  /** Lifetime in days (default 7). */
  ttlDays?: number;
  /**
   * How long a spent token still works, for a browser that never got the answer to its refresh: a
   * page loaded again while one was on its way, a phone that lost its network. Default 0: never.
   * Keep it short (30 is usual): for that long, a copied token passes for its owner's.
   */
  overlapSeconds?: number;
}

/**
 * Rotating refresh tokens with reuse detection: each refresh spends the token and issues a new
 * one; presenting a spent token means it was stolen, so the whole family is revoked and both
 * the thief and the user must sign in again (but for `overlapSeconds`). Only hashes are stored.
 */
export class RefreshTokens {
  private readonly prefix: string;
  private readonly ttlMs: number;
  private readonly overlapMs: number;

  constructor(
    private readonly store: RefreshTokenStore,
    options: RefreshTokenOptions = {},
  ) {
    this.prefix = options.prefix ?? 'rt';
    this.ttlMs = (options.ttlDays ?? 7) * 86_400_000;
    this.overlapMs = (options.overlapSeconds ?? 0) * 1000;
  }

  /** A new token at sign-in (new family) or during rotation (same family). */
  async issue(userId: string, now: Date, familyId: string = randomUUID()) {
    const token = generateToken(this.prefix);
    const expiresAt = new Date(now.getTime() + this.ttlMs);
    await this.store.insert({
      id: randomUUID(),
      userId,
      familyId,
      tokenHash: hashToken(token),
      expiresAt,
      usedAt: null,
      revokedAt: null,
    });
    return { token, familyId, expiresAt };
  }

  async rotate(token: string, now: Date): Promise<RotateResult> {
    const record = await this.store.findByHash(hashToken(token));
    if (!record) return { ok: false, reason: 'invalid' };
    if (record.revokedAt) return { ok: false, reason: 'revoked' };
    // Spent by now, or just now by a request racing this one.
    const usedAt = record.usedAt ?? ((await this.store.markUsed(record.id, now)) ? null : now);
    if (usedAt && (this.overlapMs === 0 || now.getTime() - usedAt.getTime() > this.overlapMs)) {
      await this.store.revokeFamily(record.familyId, now);
      return { ok: false, reason: 'reused' };
    }
    if (record.expiresAt <= now) return { ok: false, reason: 'expired' };
    const next = await this.issue(record.userId, now, record.familyId);
    return { ok: true, userId: record.userId, ...next };
  }

  /** Sign-out: the presented token's family stops working. */
  async revoke(token: string, now: Date): Promise<void> {
    const record = await this.store.findByHash(hashToken(token));
    if (record) await this.store.revokeFamily(record.familyId, now);
  }
}
