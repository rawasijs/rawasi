import type { OtpChallenges } from '@rawasi/nest-auth';
import type { JobQueue } from '@rawasi/nest-jobs';
import { hashPassword, verifyPassword } from '@rawasi/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service';
import type { IAuthRepository } from '../interfaces/auth.repository.interface';
import { RESET_PURPOSE } from '../jobs/send-reset-code.handler';
import { SEND_RESET_CODE } from '../jobs/send-reset-code.job';
import { PasswordService } from '../password.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const person = { id: 'u1', email: 'sara@example.com', mobile: '+966551234567', locale: 'ar' };

describe('PasswordService', () => {
  let hash: string;
  let repo: { [K in keyof IAuthRepository]: ReturnType<typeof vi.fn> };
  let otp: { issue: ReturnType<typeof vi.fn>; verify: ReturnType<typeof vi.fn> };
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  let service: PasswordService;
  const tx = { tx: true };

  beforeAll(async () => {
    hash = await hashPassword('current-password');
  });

  beforeEach(() => {
    repo = {
      findContact: vi.fn().mockResolvedValue(person),
      findPasswordHash: vi.fn().mockResolvedValue(hash),
      setPassword: vi.fn(),
      endSessions: vi.fn(),
    } as unknown as typeof repo;
    otp = { issue: vi.fn(), verify: vi.fn().mockResolvedValue({ ok: true }) };
    jobs = { enqueue: vi.fn() };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new PasswordService(
      repo as unknown as IAuthRepository,
      otp as unknown as OtpChallenges,
      jobs as unknown as JobQueue,
      prisma,
      () => NOW,
    );
  });

  it('queues a code by email or SMS for an account that exists, and nothing otherwise', async () => {
    await service.forgot({ email: 'sara@example.com' });
    expect(jobs.enqueue).toHaveBeenLastCalledWith(
      SEND_RESET_CODE,
      { userId: 'u1', via: 'email' },
      { dedupeKey: 'u1' },
    );
    await service.forgot({ mobile: '+966551234567' });
    expect(repo.findContact).toHaveBeenLastCalledWith({ mobile: '+966551234567' });
    expect(jobs.enqueue.mock.calls[1]![1]).toEqual({ userId: 'u1', via: 'sms' });
    repo.findContact.mockResolvedValue(null);
    await service.forgot({ email: 'nobody@example.com' });
    expect(jobs.enqueue).toHaveBeenCalledTimes(2);
  });

  it('resets with the right code: a new hash, and every session ends', async () => {
    await service.reset({ email: 'sara@example.com' }, '123456', 'a-new-long-password');
    expect(otp.verify).toHaveBeenCalledWith('sara@example.com', RESET_PURPOSE, '123456', NOW);
    const newHash = repo.setPassword.mock.calls[0]![1] as string;
    expect(await verifyPassword('a-new-long-password', newHash)).toBe(true);
    expect(repo.setPassword).toHaveBeenCalledWith('u1', newHash, tx);
    expect(repo.endSessions).toHaveBeenCalledWith('u1', NOW, null, tx);
  });

  it('maps a refused code to OTP_INVALID or OTP_EXPIRED', async () => {
    otp.verify.mockResolvedValue({ ok: false, reason: 'invalid' });
    await expect(service.reset({ mobile: '+966551234567' }, '1', 'x')).rejects.toMatchObject({
      response: { errors: [{ code: 'OTP_INVALID' }] },
    });
    otp.verify.mockResolvedValue({ ok: false, reason: 'too_many_attempts' });
    await expect(service.reset({ mobile: '+966551234567' }, '1', 'x')).rejects.toMatchObject({
      response: { errors: [{ code: 'OTP_EXPIRED' }] },
    });
    otp.verify.mockResolvedValue({ ok: true });
    repo.findContact.mockResolvedValue(null);
    await expect(service.reset({ mobile: '+966551234567' }, '1', 'x')).rejects.toMatchObject({
      status: 400,
    });
    expect(repo.setPassword).not.toHaveBeenCalled();
  });

  it('changes my password with my current one, keeping this device signed in', async () => {
    await service.change('u1', 's1', 'current-password', 'a-new-long-password');
    expect(repo.endSessions).toHaveBeenCalledWith('u1', NOW, 's1', tx);
    await expect(service.change('u1', 's1', 'wrong', 'a-new-long-password')).rejects.toMatchObject({
      status: 400,
      response: { errors: [{ code: 'CURRENT_PASSWORD_WRONG', field: 'currentPassword' }] },
    });
    repo.findPasswordHash.mockResolvedValue(null);
    await expect(
      service.change('u1', 's1', 'current-password', 'a-new-long-password'),
    ).rejects.toMatchObject({ status: 400 });
  });
});
