import { SecretBox, totpCodeAt, totpStep } from '@rawasi/server';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env';
import type { PrismaService } from '../../../database/prisma.service';
import type { IAuthRepository, TwoFactorState } from '../interfaces/auth.repository.interface';
import { CODE_ATTEMPTS, RECOVERY_CODE_COUNT, TwoFactorService } from '../two-factor.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const box = new SecretBox({ keys: { k1: SecretBox.generateKey() }, currentKeyId: 'k1' });
const env = { APP_NAME: 'Acme' } as Env;

describe('TwoFactorService', () => {
  let repo: { [K in keyof IAuthRepository]: ReturnType<typeof vi.fn> };
  let hits: number;
  let service: TwoFactorService;
  let state: TwoFactorState;
  const tx = { tx: true };

  /** The state after setup: the secret sealed for this user. */
  const setUp = (secret: string, on = false): TwoFactorState => ({
    email: 'sara@example.com',
    sealedSecret: box.seal(secret, 'totp:u1'),
    enabledAt: on ? NOW : null,
    lastStep: null,
  });

  beforeEach(() => {
    hits = 0;
    state = { email: 'sara@example.com', sealedSecret: null, enabledAt: null, lastStep: null };
    repo = Object.fromEntries(
      [
        'findTwoFactor',
        'saveTotpSecret',
        'enableTwoFactor',
        'disableTwoFactor',
        'useTotpStep',
        'replaceRecoveryCodes',
        'useRecoveryCode',
      ].map((k) => [k, vi.fn()]),
    ) as typeof repo;
    repo.findTwoFactor = vi.fn(() => Promise.resolve(state));
    repo.useTotpStep.mockResolvedValue(true);
    const storage: ThrottlerStorage = {
      increment: (_key, ttl, limit) => {
        hits++;
        return Promise.resolve({
          totalHits: hits,
          timeToExpire: ttl,
          isBlocked: hits > limit,
          timeToBlockExpire: 0,
        });
      },
    };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new TwoFactorService(
      repo as unknown as IAuthRepository,
      box,
      storage,
      prisma,
      env,
      () => NOW,
    );
  });

  it('sets up: a sealed secret, the otpauth link and its QR code', async () => {
    const out = await service.setup('u1');
    expect(out.otpauthUrl).toBe(
      `otpauth://totp/Acme%3Asara%40example.com?secret=${out.secret}&issuer=Acme&algorithm=SHA1&digits=6&period=30`,
    );
    expect(out.qrCode).toMatch(/^data:image\/png;base64,/);
    const sealed = repo.saveTotpSecret.mock.calls[0]![1] as string;
    expect(sealed).not.toContain(out.secret);
    expect(box.open(sealed, 'totp:u1')).toBe(out.secret);
    expect(() => box.open(sealed, 'totp:u2')).toThrow();
  });

  it('turns on with a right code, keeping only the hashes of the recovery codes', async () => {
    const secret = (await service.setup('u1')).secret;
    state = setUp(secret);
    const step = totpStep(NOW);
    const { recoveryCodes } = await service.enable('u1', totpCodeAt(secret, step));
    expect(recoveryCodes).toHaveLength(RECOVERY_CODE_COUNT);
    expect(recoveryCodes[0]).toMatch(/^[a-z2-7]{5}-[a-z2-7]{5}$/);
    expect(repo.enableTwoFactor).toHaveBeenCalledWith('u1', NOW, step, tx);
    const hashes = repo.replaceRecoveryCodes.mock.calls[0]![1] as string[];
    expect(hashes).toHaveLength(RECOVERY_CODE_COUNT);
    expect(hashes.join()).not.toContain(recoveryCodes[0]!.replace('-', ''));
  });

  it('refuses a wrong code, an unstarted setup, and turning on twice', async () => {
    await expect(service.enable('u1', '123456')).rejects.toMatchObject({
      response: { errors: [{ code: 'MFA_SETUP_REQUIRED' }] },
    });
    state = setUp('JBSWY3DPEHPK3PXP');
    const right = totpCodeAt('JBSWY3DPEHPK3PXP', totpStep(NOW));
    await expect(
      service.enable('u1', right === '000000' ? '111111' : '000000'),
    ).rejects.toMatchObject({
      response: { errors: [{ code: 'MFA_INVALID' }] },
    });
    state = setUp('JBSWY3DPEHPK3PXP', true);
    await expect(service.setup('u1')).rejects.toMatchObject({
      response: { errors: [{ code: 'MFA_ALREADY_ENABLED' }] },
    });
    await expect(service.enable('u1', right)).rejects.toMatchObject({ status: 409 });
  });

  it('checks a sign-in code once per step, and recovery codes in any case', async () => {
    state = setUp('JBSWY3DPEHPK3PXP', true);
    const code = totpCodeAt('JBSWY3DPEHPK3PXP', totpStep(NOW));
    expect(await service.check('u1', code)).toBe(true);
    expect(repo.useTotpStep).toHaveBeenCalledWith('u1', totpStep(NOW));
    repo.useTotpStep.mockResolvedValue(false); // the same step again: a replay
    expect(await service.check('u1', code)).toBe(false);

    repo.useRecoveryCode.mockResolvedValue(true);
    expect(await service.check('u1', 'ABCDE-FGHIJ')).toBe(true);
    const [, hash, at] = repo.useRecoveryCode.mock.calls[0]! as [string, string, Date];
    await service.check('u1', 'abcde fghij');
    expect(repo.useRecoveryCode.mock.calls[1]![1]).toBe(hash);
    expect(at).toBe(NOW);
  });

  it('says no for someone without two-step sign-in', async () => {
    expect(await service.check('u1', '123456')).toBe(false);
    repo.findTwoFactor.mockResolvedValue(null);
    expect(await service.check('u1', '123456')).toBe(false);
  });

  it('turns off with a code, and refuses when it is off or the code is wrong', async () => {
    await expect(service.disable('u1', '123456')).rejects.toMatchObject({
      response: { errors: [{ code: 'MFA_NOT_ENABLED' }] },
    });
    state = setUp('JBSWY3DPEHPK3PXP', true);
    repo.useRecoveryCode.mockResolvedValue(false);
    await expect(service.disable('u1', 'abcde-fghij')).rejects.toMatchObject({ status: 400 });
    repo.useRecoveryCode.mockResolvedValue(true);
    await service.disable('u1', 'abcde-fghij');
    expect(repo.disableTwoFactor).toHaveBeenCalledWith('u1', tx);
  });

  it('gives a person a few tries, then RATE_LIMITED', async () => {
    state = setUp('JBSWY3DPEHPK3PXP', true);
    repo.useRecoveryCode.mockResolvedValue(false);
    for (let i = 0; i < CODE_ATTEMPTS.limit; i++)
      expect(await service.check('u1', 'wrong-code')).toBe(false);
    await expect(service.check('u1', 'wrong-code')).rejects.toMatchObject({ status: 429 });
  });

  it('answers 404 for a person who is gone', async () => {
    repo.findTwoFactor.mockResolvedValue(null);
    await expect(service.setup('u1')).rejects.toMatchObject({ status: 404 });
  });
});
