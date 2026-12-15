import { describe, expect, it } from 'vitest';
import { OtpChallenges, type OtpRecord, type OtpStore } from '../otp';

class MemoryOtp implements OtpStore {
  rows: OtpRecord[] = [];
  insert(r: OtpRecord) {
    this.rows.push({ ...r });
    return Promise.resolve();
  }
  findLatest(d: string, p: string) {
    return Promise.resolve(
      [...this.rows]
        .reverse()
        .find((r) => r.destination === d && r.purpose === p && !r.consumedAt) ?? null,
    );
  }
  incrementAttempts(id: string) {
    const r = this.rows.find((x) => x.id === id)!;
    r.attempts++;
    return Promise.resolve(r.attempts);
  }
  consume(id: string, at: Date) {
    const r = this.rows.find((x) => x.id === id)!;
    if (r.consumedAt) return Promise.resolve(false);
    r.consumedAt = at;
    return Promise.resolve(true);
  }
  countSince(d: string, since: Date) {
    return Promise.resolve(
      this.rows.filter((r) => r.destination === d && r.createdAt >= since).length,
    );
  }
}

const t0 = new Date('2026-12-14T10:00:00Z');
const at = (s: number) => new Date(t0.getTime() + s * 1000);
const phone = '+966551234567';

describe('OtpChallenges', () => {
  it('issues a code, stores only its hash, and accepts it once', async () => {
    const store = new MemoryOtp();
    const otp = new OtpChallenges(store);
    const issued = await otp.issue(phone, 'login', t0);
    if (!issued.ok) throw new Error('not issued');
    expect(issued.code).toMatch(/^\d{6}$/);
    expect(JSON.stringify(store.rows)).not.toContain(issued.code);
    expect(await otp.verify(phone, 'login', issued.code, at(10))).toEqual({ ok: true });
    expect(await otp.verify(phone, 'login', issued.code, at(11))).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
  it('never accepts a code for another purpose', async () => {
    const otp = new OtpChallenges(new MemoryOtp());
    const issued = await otp.issue(phone, 'login', t0);
    expect(issued.ok && (await otp.verify(phone, 'reset-password', issued.code, at(1)))).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
  it('expires', async () => {
    const otp = new OtpChallenges(new MemoryOtp(), { ttlMinutes: 1 });
    const issued = await otp.issue(phone, 'login', t0);
    expect(issued.ok && (await otp.verify(phone, 'login', issued.code, at(61)))).toEqual({
      ok: false,
      reason: 'expired',
    });
  });
  it('dies after too many wrong tries, even with the right code after', async () => {
    const otp = new OtpChallenges(new MemoryOtp(), { maxAttempts: 2 });
    const issued = await otp.issue(phone, 'login', t0);
    expect(await otp.verify(phone, 'login', '000000x', at(1))).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(await otp.verify(phone, 'login', 'wrong', at(2))).toEqual({
      ok: false,
      reason: 'too_many_attempts',
    });
    expect(issued.ok && (await otp.verify(phone, 'login', issued.code, at(3)))).toEqual({
      ok: false,
      reason: 'too_many_attempts',
    });
  });
  it('limits resends and codes per hour', async () => {
    const otp = new OtpChallenges(new MemoryOtp(), { resendAfterSeconds: 60, maxPerHour: 2 });
    await otp.issue(phone, 'login', t0);
    expect(await otp.issue(phone, 'login', at(30))).toEqual({
      ok: false,
      reason: 'too_soon',
      retryAfterSeconds: 30,
    });
    expect((await otp.issue(phone, 'login', at(61))).ok).toBe(true);
    expect(await otp.issue(phone, 'login', at(200))).toMatchObject({
      ok: false,
      reason: 'too_many',
    });
  });
});
