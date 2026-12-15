import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { RefreshTokens } from '@rawasi/nest-auth';
import { hashPassword, needsRehash, verifyPassword } from '@rawasi/server';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { AccessTokens } from './access-tokens';
import type { MeDto, SessionDto } from './dto/session.dto';
import {
  AUTH_REPOSITORY,
  type IAuthRepository,
  type SessionUser,
} from './interfaces/auth.repository.interface';
import type { IAuthService } from './interfaces/auth.service.interface';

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
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async login(email: string, password: string): Promise<SessionDto> {
    const candidate = await this.repo.findForLogin(email);
    const ok = await verifyPassword(password, candidate?.passwordHash ?? DUMMY_HASH);
    if (!candidate || !ok || !candidate.isActive) throw invalidCredentials();
    const rehash = needsRehash(candidate.passwordHash) ? await hashPassword(password) : undefined;
    await this.repo.recordLogin(candidate.id, this.now(), rehash);
    const refresh = await this.refreshTokens.issue(candidate.id, this.now());
    return this.session(candidate.id, refresh.token, refresh.expiresAt);
  }

  async refresh(refreshToken: string): Promise<SessionDto> {
    const result = await this.refreshTokens.rotate(refreshToken, this.now());
    if (!result.ok) throw signInAgain();
    return this.session(result.userId, result.token, result.expiresAt);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokens.revoke(refreshToken, this.now());
  }

  async me(userId: string): Promise<MeDto> {
    const user = await this.repo.findSessionUser(userId);
    if (!user) throw signInAgain();
    return toMe(user);
  }

  private async session(
    userId: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ): Promise<SessionDto> {
    const user = await this.repo.findSessionUser(userId);
    if (!user) throw signInAgain();
    return {
      accessToken: await this.accessTokens.sign(userId),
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
  locale: u.locale,
  isAdmin: u.isAdmin,
  role: u.role,
  permissions: u.permissions,
});
