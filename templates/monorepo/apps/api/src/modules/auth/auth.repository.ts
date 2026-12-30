import { Injectable } from '@nestjs/common';
import type { RefreshTokenRecord } from '@rawasi/nest-auth';
import { heldKeys } from '../../common/authority';
import { textList } from '../../database/engine';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  Contact,
  IAuthRepository,
  // rawasi:feature organizations
  MembershipRow,
  // rawasi:end organizations
  NewAccount,
  NewSession,
  SessionUser,
} from './interfaces/auth.repository.interface';

@Injectable()
export class AuthRepository implements IAuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findForLogin(email: string) {
    const u = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, isActive: true, totpEnabledAt: true },
    });
    return u
      ? {
          id: u.id,
          passwordHash: u.passwordHash,
          isActive: u.isActive,
          twoFactor: !!u.totpEnabledAt,
        }
      : null;
  }

  async findSessionUser(userId: string, sessionId?: string): Promise<SessionUser | null> {
    const u = await this.prisma.user.findFirst({
      where: {
        id: userId,
        isActive: true,
        ...(sessionId ? { sessions: { some: { id: sessionId, revokedAt: null } } } : {}),
      },
      include: { role: { select: { id: true, name: true, permissions: true } } },
    });
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      mobile: u.mobile,
      locale: u.locale,
      isAdmin: u.isAdmin,
      twoFactor: !!u.totpEnabledAt,
      staffRole: u.role ? { id: u.role.id, name: u.role.name } : null,
      permissions: heldKeys({
        role: textList(u.role?.permissions),
        granted: textList(u.grantedPermissions),
        denied: textList(u.deniedPermissions),
      }),
    };
  }

  // rawasi:feature organizations
  async findMemberships(userId: string): Promise<MembershipRow[]> {
    const rows = await this.prisma.membership.findMany({
      where: { userId },
      select: {
        grantedPermissions: true,
        deniedPermissions: true,
        organization: { select: { id: true, name: true, isActive: true } },
        role: { select: { id: true, name: true, isOwner: true, permissions: true } },
      },
      // The one joined first leads: where someone acts until they choose another.
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ organization, role, ...own }) => ({
      organization,
      role: {
        ...role,
        permissions: heldKeys({
          role: textList(role.permissions),
          granted: textList(own.grantedPermissions),
          denied: textList(own.deniedPermissions),
        }),
      },
    }));
  }
  // rawasi:end organizations

  async emailTaken(email: string) {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }

  async mobileTaken(mobile: string) {
    return (await this.prisma.user.count({ where: { mobile } })) > 0;
  }

  createAccount(data: NewAccount, db: Db = this.prisma) {
    return db.user.create({ data, select: { id: true } });
  }

  async recordLogin(userId: string, at: Date, newPasswordHash?: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: at, ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}) },
    });
  }

  // Sessions: one per sign-in, its id the refresh tokens' family.

  async createSession(s: NewSession) {
    await this.prisma.session.create({ data: { ...s, lastUsedAt: s.createdAt } });
  }

  async touchSession(id: string, at: Date, expiresAt: Date) {
    const { count } = await this.prisma.session.updateMany({
      where: { id, revokedAt: null },
      data: { lastUsedAt: at, expiresAt },
    });
    return count === 1;
  }

  async findSessions(userId: string, now: Date, page: { skip: number; take: number }) {
    const where = { userId, revokedAt: null, expiresAt: { gt: now } };
    const [rows, total] = await Promise.all([
      this.prisma.session.findMany({
        where,
        select: { id: true, device: true, createdAt: true, lastUsedAt: true },
        orderBy: [{ lastUsedAt: 'desc' }, { id: 'desc' }],
        ...page,
      }),
      this.prisma.session.count({ where }),
    ]);
    return { rows, total };
  }

  async ownsSession(userId: string, sessionId: string, now: Date) {
    return (
      (await this.prisma.session.count({
        where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
      })) === 1
    );
  }

  async endSessions(userId: string, at: Date, keepId?: string | null, db: Db = this.prisma) {
    const others = keepId ? { not: keepId } : undefined;
    await db.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(others ? { familyId: others } : {}) },
      data: { revokedAt: at },
    });
    await db.session.updateMany({
      where: { userId, revokedAt: null, ...(others ? { id: others } : {}) },
      data: { revokedAt: at },
    });
  }

  // @rawasi/nest-auth's refresh token store.

  async insert(r: RefreshTokenRecord) {
    await this.prisma.refreshToken.create({ data: r });
  }

  findByHash(tokenHash: string) {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        familyId: true,
        tokenHash: true,
        expiresAt: true,
        usedAt: true,
        revokedAt: true,
      },
    });
  }

  /** Conditional update: of two racing refreshes only one sees count 1. */
  async markUsed(id: string, usedAt: Date) {
    return (
      (await this.prisma.refreshToken.updateMany({ where: { id, usedAt: null }, data: { usedAt } }))
        .count === 1
    );
  }

  /** Sign-out, a reused token, or a session ended from the list: the family and its session end together. */
  async revokeFamily(familyId: string, revokedAt: Date) {
    await this.prisma.$transaction([
      this.prisma.refreshToken.updateMany({
        where: { familyId, revokedAt: null },
        data: { revokedAt },
      }),
      this.prisma.session.updateMany({
        where: { id: familyId, revokedAt: null },
        data: { revokedAt },
      }),
    ]);
  }

  // People: a password reset, a password change, two-step sign-in.

  findContact(
    by: { email: string } | { mobile: string } | { id: string },
  ): Promise<Contact | null> {
    return this.prisma.user.findFirst({
      where: { ...by, isActive: true },
      select: { id: true, email: true, mobile: true, locale: true },
    });
  }

  async findPasswordHash(userId: string) {
    const u = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      select: { passwordHash: true },
    });
    return u?.passwordHash ?? null;
  }

  async setPassword(userId: string, passwordHash: string, db: Db = this.prisma) {
    await db.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  async findTwoFactor(userId: string) {
    const u = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      select: { email: true, totpSecret: true, totpEnabledAt: true, totpLastStep: true },
    });
    return u
      ? {
          email: u.email,
          sealedSecret: u.totpSecret,
          enabledAt: u.totpEnabledAt,
          lastStep: u.totpLastStep,
        }
      : null;
  }

  async saveTotpSecret(userId: string, sealedSecret: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { totpSecret: sealedSecret, totpEnabledAt: null, totpLastStep: null },
    });
  }

  async enableTwoFactor(userId: string, at: Date, step: number, db: Db = this.prisma) {
    await db.user.update({
      where: { id: userId },
      data: { totpEnabledAt: at, totpLastStep: step },
    });
  }

  async disableTwoFactor(userId: string, db: Db = this.prisma) {
    await db.user.update({
      where: { id: userId },
      data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null },
    });
    await db.recoveryCode.deleteMany({ where: { userId } });
  }

  /** Conditional update: of two requests with codes of one step, only one gets through. */
  async useTotpStep(userId: string, step: number) {
    const { count } = await this.prisma.user.updateMany({
      where: {
        id: userId,
        OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
      },
      data: { totpLastStep: step },
    });
    return count === 1;
  }

  async replaceRecoveryCodes(userId: string, codeHashes: string[], db: Db = this.prisma) {
    await db.recoveryCode.deleteMany({ where: { userId } });
    await db.recoveryCode.createMany({
      data: codeHashes.map((codeHash) => ({ userId, codeHash })),
    });
  }

  async useRecoveryCode(userId: string, codeHash: string, at: Date) {
    const { count } = await this.prisma.recoveryCode.updateMany({
      where: { userId, codeHash, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }
}
