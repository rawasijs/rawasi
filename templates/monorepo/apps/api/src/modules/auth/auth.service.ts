import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { RefreshTokens } from '@rawasi/nest-auth';
import { hashPassword, needsRehash, verifyPassword } from '@rawasi/server';
import { paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
// rawasi:feature organizations
import { keysIn } from '../../common/organization';
// rawasi:end organizations
import { ENV, type Env } from '../../config/env';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
// rawasi:feature organizations
import {
  ORGANIZATIONS_SERVICE,
  type IOrganizationsService,
} from '../organizations/interfaces/organizations.service.interface';
// rawasi:end organizations
import { AccessTokens } from './access-tokens';
import type { LoginDto, SignUpDto } from './dto/login.dto';
import type { DeviceSessionDto, MeDto, SessionDto, SignUpStatusDto } from './dto/session.dto';
import { AUTH_REPOSITORY, type IAuthRepository } from './interfaces/auth.repository.interface';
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
    // rawasi:feature organizations
    @Inject(ORGANIZATIONS_SERVICE) private readonly organizations: IOrganizationsService,
    // rawasi:end organizations
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  signUpStatus(): SignUpStatusDto {
    return { open: this.env.SIGN_UP === 'open' };
  }

  async signUp(dto: SignUpDto): Promise<SessionDto> {
    if (this.env.SIGN_UP !== 'open')
      throw AppError.of(HttpStatus.FORBIDDEN, ERROR_CODES.SIGN_UP_CLOSED, 'Signing up is closed');
    if (await this.repo.emailTaken(dto.email)) throw emailTaken();
    if (dto.mobile && (await this.repo.mobileTaken(dto.mobile))) throw mobileTaken();
    const passwordHash = await hashPassword(dto.password);
    const locale = dto.locale ?? 'ar';
    let userId: string;
    try {
      userId = await this.prisma.$transaction(async (tx) => {
        const { id } = await this.repo.createAccount(
          { email: dto.email, name: dto.name, passwordHash, locale, mobile: dto.mobile ?? null },
          tx,
        );
        // rawasi:feature organizations
        await this.organizations.create({ name: dto.organizationName, locale }, id, tx);
        // rawasi:end organizations
        return id;
      });
    } catch (e) {
      if (isUniqueViolation(e))
        throw dto.mobile && (await this.repo.mobileTaken(dto.mobile))
          ? mobileTaken()
          : emailTaken();
      throw e;
    }
    await this.repo.recordLogin(userId, this.now());
    return this.startSession(userId, dto.device ?? null);
  }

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

  async signInAs(userId: string, device: string | null): Promise<SessionDto> {
    if (!(await this.repo.findSessionUser(userId))) throw signInAgain();
    await this.repo.recordLogin(userId, this.now());
    return this.startSession(userId, device);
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

  /** Who I am (with organizations: in each of mine, my role and what I may do there). */
  async me(userId: string): Promise<MeDto> {
    const u = await this.repo.findSessionUser(userId);
    if (!u) throw signInAgain();
    // rawasi:feature organizations
    const memberships = await this.repo.findMemberships(u.id);
    // rawasi:end organizations
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      mobile: u.mobile,
      locale: u.locale,
      isAdmin: u.isAdmin,
      twoFactor: u.twoFactor,
      staffRole: u.staffRole,
      permissions: u.permissions,
      // rawasi:feature organizations
      organizations: memberships.map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        isActive: m.organization.isActive,
        role: { id: m.role.id, name: m.role.name, isOwner: m.role.isOwner },
        permissions: keysIn(m.role, u),
      })),
      // rawasi:end organizations
    };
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
    const user = await this.me(userId);
    return {
      accessToken: await this.accessTokens.sign(userId, sessionId),
      expiresIn: this.accessTokens.ttlSeconds,
      refreshToken,
      refreshExpiresAt,
      user,
    };
  }
}

const emailTaken = () =>
  AppError.conflict(
    ERROR_CODES.USER_EMAIL_TAKEN,
    'Someone already signs in with this email',
    'email',
  );
const mobileTaken = () =>
  AppError.conflict(ERROR_CODES.USER_MOBILE_TAKEN, 'This mobile is already used', 'mobile');
