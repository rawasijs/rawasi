import { createHash, randomUUID } from 'node:crypto';
import { randomDigits, safeEqual } from '@rawasi/server';

export interface OtpRecord {
  id: string;
  /** Where the code went: a normalized phone or email. */
  destination: string;
  /** What it is for (`login`, `verify-phone`, `reset-password`); a code for one never works for another. */
  purpose: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  consumedAt: Date | null;
  createdAt: Date;
}

/** The project's `otp_challenges` table, or Redis. */
export interface OtpStore {
  insert(record: OtpRecord): Promise<void>;
  /** The newest code for this destination and purpose that is not consumed. */
  findLatest(destination: string, purpose: string): Promise<OtpRecord | null>;
  /** Adds one failed try and returns the new count (atomic). */
  incrementAttempts(id: string): Promise<number>;
  /** Marks it used; true only for the call that did it. */
  consume(id: string, at: Date): Promise<boolean>;
  /** Codes sent to this destination since a time (for the hourly cap). */
  countSince(destination: string, since: Date): Promise<number>;
}

export interface OtpOptions {
  digits?: number;
  /** Minutes a code works (default 5). */
  ttlMinutes?: number;
  /** Wrong tries before a code is dead (default 5). */
  maxAttempts?: number;
  /** Seconds before another code can be sent to the same place (default 60). */
  resendAfterSeconds?: number;
  /** Codes per destination per hour (default 5). */
  maxPerHour?: number;
}

export type IssueResult =
  | { ok: true; code: string; expiresAt: Date }
  | { ok: false; reason: 'too_soon' | 'too_many'; retryAfterSeconds: number };

export type VerifyResult =
  { ok: true } | { ok: false; reason: 'invalid' | 'expired' | 'too_many_attempts' };

const hash = (id: string, code: string) =>
  createHash('sha256').update(`${id}:${code}`).digest('hex');

/**
 * One-time codes by SMS or email: only a hash is stored, a code works once, for one purpose,
 * for a few minutes and a few tries; sending is limited per destination. Map `invalid` to
 * `OTP_INVALID`, `expired`/`too_many_attempts` to `OTP_EXPIRED`, `too_soon`/`too_many` to
 * `RATE_LIMITED`. Hand `code` to the SMS or email sender, never to a log.
 */
export class OtpChallenges {
  private readonly o: Required<OtpOptions>;

  constructor(
    private readonly store: OtpStore,
    options: OtpOptions = {},
  ) {
    this.o = {
      digits: options.digits ?? 6,
      ttlMinutes: options.ttlMinutes ?? 5,
      maxAttempts: options.maxAttempts ?? 5,
      resendAfterSeconds: options.resendAfterSeconds ?? 60,
      maxPerHour: options.maxPerHour ?? 5,
    };
  }

  async issue(destination: string, purpose: string, now: Date): Promise<IssueResult> {
    const latest = await this.store.findLatest(destination, purpose);
    if (latest) {
      const wait = Math.ceil(
        (latest.createdAt.getTime() + this.o.resendAfterSeconds * 1000 - now.getTime()) / 1000,
      );
      if (wait > 0) return { ok: false, reason: 'too_soon', retryAfterSeconds: wait };
    }
    if (
      (await this.store.countSince(destination, new Date(now.getTime() - 3_600_000))) >=
      this.o.maxPerHour
    ) {
      return { ok: false, reason: 'too_many', retryAfterSeconds: 3600 };
    }
    const id = randomUUID();
    const code = randomDigits(this.o.digits);
    const expiresAt = new Date(now.getTime() + this.o.ttlMinutes * 60_000);
    await this.store.insert({
      id,
      destination,
      purpose,
      codeHash: hash(id, code),
      expiresAt,
      attempts: 0,
      consumedAt: null,
      createdAt: now,
    });
    return { ok: true, code, expiresAt };
  }

  async verify(
    destination: string,
    purpose: string,
    code: string,
    now: Date,
  ): Promise<VerifyResult> {
    const record = await this.store.findLatest(destination, purpose);
    if (!record) return { ok: false, reason: 'invalid' };
    if (record.expiresAt <= now) return { ok: false, reason: 'expired' };
    if (record.attempts >= this.o.maxAttempts) return { ok: false, reason: 'too_many_attempts' };
    const clean = code.replace(/\s/g, '');
    if (!safeEqual(hash(record.id, clean), record.codeHash)) {
      const attempts = await this.store.incrementAttempts(record.id);
      return {
        ok: false,
        reason: attempts >= this.o.maxAttempts ? 'too_many_attempts' : 'invalid',
      };
    }
    return (await this.store.consume(record.id, now))
      ? { ok: true }
      : { ok: false, reason: 'invalid' };
  }
}
