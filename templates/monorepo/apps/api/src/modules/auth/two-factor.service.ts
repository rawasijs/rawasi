import { randomBytes } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectThrottlerStorage, type ThrottlerStorage } from '@nestjs/throttler';
import {
  base32Encode,
  generateTotpSecret,
  hashToken,
  otpauthUrl,
  SecretBox,
  verifyTotp,
} from '@rawasi/server';
import QRCode from 'qrcode';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../database/prisma.service';
import type { RecoveryCodesDto, TwoFactorSetupDto } from './dto/two-factor.dto';
import {
  AUTH_REPOSITORY,
  type IAuthRepository,
  type TwoFactorState,
} from './interfaces/auth.repository.interface';
import type { ITwoFactorService } from './interfaces/two-factor.service.interface';

/** Codes tried per person in a window, wrong or right: then RATE_LIMITED until it passes. */
export const CODE_ATTEMPTS = { limit: 5, windowMs: 5 * 60_000 };
export const RECOVERY_CODE_COUNT = 10;

/** `k3vq7-m2xpa`: 50 random bits, letters and digits that do not look alike. */
const newRecoveryCode = () => {
  const raw = base32Encode(randomBytes(7)).slice(0, 10).toLowerCase();
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
};
const recoveryHash = (code: string) => hashToken(code.toLowerCase().replace(/[^a-z0-9]/g, ''));
const sealContext = (userId: string) => `totp:${userId}`;

const invalidCode = () =>
  AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.MFA_INVALID, 'The code is wrong or was used');

/**
 * Two-step sign-in with an authenticator app (TOTP, RFC 6238): the secret is sealed at rest, a
 * code is never accepted twice, recovery codes stand in for a lost phone, and each person gets a
 * few tries at a time.
 */
@Injectable()
export class TwoFactorService implements ITwoFactorService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repo: IAuthRepository,
    private readonly box: SecretBox,
    @InjectThrottlerStorage() private readonly attempts: ThrottlerStorage,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async setup(userId: string): Promise<TwoFactorSetupDto> {
    const state = await this.state(userId);
    if (state.enabledAt) throw this.alreadyOn();
    const secret = generateTotpSecret();
    await this.repo.saveTotpSecret(userId, this.box.seal(secret, sealContext(userId)));
    const url = otpauthUrl(secret, state.email, this.env.APP_NAME);
    return { secret, otpauthUrl: url, qrCode: await QRCode.toDataURL(url, { margin: 1 }) };
  }

  async enable(userId: string, code: string): Promise<RecoveryCodesDto> {
    const state = await this.state(userId);
    if (state.enabledAt) throw this.alreadyOn();
    if (!state.sealedSecret)
      throw AppError.conflict(ERROR_CODES.MFA_SETUP_REQUIRED, 'Start the setup first');
    await this.countAttempt(userId);
    const step = verifyTotp(this.secretOf(userId, state.sealedSecret), code, this.now(), {
      lastUsedStep: state.lastStep,
    });
    if (step === null) throw invalidCode();
    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, newRecoveryCode);
    await this.prisma.$transaction(async (tx) => {
      await this.repo.enableTwoFactor(userId, this.now(), step, tx);
      await this.repo.replaceRecoveryCodes(userId, recoveryCodes.map(recoveryHash), tx);
    });
    return { recoveryCodes };
  }

  async disable(userId: string, code: string): Promise<void> {
    const state = await this.state(userId);
    if (!state.enabledAt)
      throw AppError.conflict(ERROR_CODES.MFA_NOT_ENABLED, 'Two-step sign-in is off');
    if (!(await this.codeIsRight(userId, state, code))) throw invalidCode();
    await this.prisma.$transaction((tx) => this.repo.disableTwoFactor(userId, tx));
  }

  async check(userId: string, code: string): Promise<boolean> {
    const state = await this.repo.findTwoFactor(userId);
    return !!state?.enabledAt && (await this.codeIsRight(userId, state, code));
  }

  /** Six digits: the app's code for now (once); anything else: an unused recovery code. */
  private async codeIsRight(userId: string, state: TwoFactorState, code: string) {
    await this.countAttempt(userId);
    if (/^\d{6}$/.test(code)) {
      if (!state.sealedSecret) return false;
      const step = verifyTotp(this.secretOf(userId, state.sealedSecret), code, this.now(), {
        lastUsedStep: state.lastStep,
      });
      return step !== null && (await this.repo.useTotpStep(userId, step));
    }
    return this.repo.useRecoveryCode(userId, recoveryHash(code), this.now());
  }

  private async countAttempt(userId: string) {
    const { limit, windowMs } = CODE_ATTEMPTS;
    const { isBlocked } = await this.attempts.increment(
      `two-factor:${userId}`,
      windowMs,
      limit,
      windowMs,
      'two-factor',
    );
    if (isBlocked)
      throw AppError.of(
        HttpStatus.TOO_MANY_REQUESTS,
        ERROR_CODES.RATE_LIMITED,
        'Too many codes tried: wait a few minutes',
      );
  }

  private secretOf(userId: string, sealed: string) {
    return this.box.open(sealed, sealContext(userId));
  }

  private async state(userId: string): Promise<TwoFactorState> {
    const state = await this.repo.findTwoFactor(userId);
    if (!state) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'User not found');
    return state;
  }

  private alreadyOn() {
    return AppError.conflict(ERROR_CODES.MFA_ALREADY_ENABLED, 'Two-step sign-in is already on');
  }
}
