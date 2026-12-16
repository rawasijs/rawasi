import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { RefreshTokens } from '@rawasi/nest-auth';
import { hashPassword, needsRehash, verifyPassword } from '@rawasi/server';
import { paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { AccessTokens } from './access-tokens';
import type { LoginDto } from './dto/login.dto';
import type { DeviceSessionDto, MeDto, SessionDto } from './dto/session.dto';
import {
  AUTH_REPOSITORY,
  type IAuthRepository,
  type SessionUser,
} from './interfaces/auth.repository.interface';
import type { IAuthService } from './interfaces/auth.service.interface';
import {
  TWO_FACTOR_SERVICE,
  type ITwoFactorService,
} from './interfaces/two-factor.service.interface';

/** Checked when the email is unknown, so a wrong email takes as long as a wrong password. */
const DUMMY_HASH =
  'scrypt$15$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

const invalidCredentials = () =>
  AppError.of(
    HttpStatus.UNAUTHORIZED,
    ERROR_CODES.INVALID_CREDENTIALS,
    'Email or password is wrong',
  );
const signInAgain = () =>
  AppError.of(HttpStatus.UNAUTHORIZED, ERROR_CODES.UNAUTHENTICATED, 'Sign in again');

@Injectable()
export class AuthService implements IAuthService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repo: IAuthRepository,
    private readonly accessTokens: AccessTokens,
    private readonly refreshTokens: RefreshTokens,
    @Inject(TWO_FACTOR_SERVICE) private readonly twoFactor: ITwoFactorService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async login(dto: LoginDto): Promise<SessionDto> {
    const candidate = await this.repo.findForLogin(dto.email);
    const ok = await verifyPassword(dto.password, candidate?.passwordHash ?? DUMMY_HASH);
    if (!candidate || !ok || !candidate.isActive) throw invalidCredentials();
    if (candidate.twoFactor) {
      if (!dto.code)
        throw AppError.of(
          HttpStatus.UNAUTHORIZED,
          ERROR_CODES.MFA_REQUIRED,
          'Enter the code from your authenticator app',
        );
      if (!(await this.twoFactor.check(candidate.id, dto.code)))
        throw AppError.of(
          HttpStatus.UNAUTHORIZED,
          ERROR_CODES.MFA_INVALID,
          'The code is wrong or was used',
        );
    }
    const rehash = needsRehash(candidate.passwordHash)
      ? await hashPassword(dto.password)
      : undefined;
    await this.repo.recordLogin(candidate.id, this.now(), rehash);
    return this.startSession(candidate.id, dto.device ?? null);
  }

  async refresh(refreshToken: string): Promise<SessionDto> {
    const result = await this.refreshTokens.rotate(refreshToken, this.now());
    if (!result.ok) throw signInAgain();
    // A session ended from another device stays ended, whatever token comes back.
    if (!(await this.repo.touchSession(result.familyId, this.now(), result.expiresAt)))
      throw signInAgain();
    return this.session(result.userId, result.familyId, result.token, result.expiresAt);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokens.revoke(refreshToken, this.now());
  }

  async me(userId: string): Promise<MeDto> {
    const user = await this.repo.findSessionUser(userId);
    if (!user) throw signInAgain();
    return toMe(user);
  }

  async sessions(userId: string, currentId: string | null, q: { page: number; limit: number }) {
    const { rows, total } = await this.repo.findSessions(userId, this.now(), {
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<DeviceSessionDto>(
      rows.map((s) => ({ ...s, current: s.id === currentId })),
      total,
      q.page,
      q.limit,
    );
  }

  async endSession(userId: string, sessionId: string): Promise<void> {
    if (!(await this.repo.ownsSession(userId, sessionId, this.now())))
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Session not found');
    await this.repo.revokeFamily(sessionId, this.now());
  }

  async endOtherSessions(userId: string, currentId: string | null): Promise<void> {
    await this.repo.endSessions(userId, this.now(), currentId);
  }

  /** A sign-in: a new session (a new refresh token family) for this device. */
  private async startSession(userId: string, device: string | null): Promise<SessionDto> {
    const now = this.now();
    const refresh = await this.refreshTokens.issue(userId, now);
    await this.repo.createSession({
      id: refresh.familyId,
      userId,
      device,
      createdAt: now,
      expiresAt: refresh.expiresAt,
    });
    return this.session(userId, refresh.familyId, refresh.token, refresh.expiresAt);
  }

  private async session(
    userId: string,
    sessionId: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ): Promise<SessionDto> {
    const user = await this.repo.findSessionUser(userId);
    if (!user) throw signInAgain();
    return {
      accessToken: await this.accessTokens.sign(userId, sessionId),
      expiresIn: this.accessTokens.ttlSeconds,
      refreshToken,
      refreshExpiresAt,
      user: toMe(user),
    };
  }
}

const toMe = (u: SessionUser): MeDto => ({
  id: u.id,
  email: u.email,
  name: u.name,
  mobile: u.mobile,
  locale: u.locale,
  isAdmin: u.isAdmin,
  twoFactor: u.twoFactor,
  role: u.role,
  permissions: u.permissions,
});
