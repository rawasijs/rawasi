import { Injectable } from '@nestjs/common';
import type { RefreshTokenRecord } from '@rawasi/nest-auth';
import { PrismaService } from '../../database/prisma.service';
import type { IAuthRepository, SessionUser } from './interfaces/auth.repository.interface';

@Injectable()
export class AuthRepository implements IAuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findForLogin(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, isActive: true },
    });
  }

  async findSessionUser(userId: string): Promise<SessionUser | null> {
    const u = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      include: { role: { select: { id: true, name: true, permissions: true } } },
    });
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      locale: u.locale,
      isAdmin: u.isAdmin,
      role: u.role ? { id: u.role.id, name: u.role.name } : null,
      permissions: u.role?.permissions ?? [],
    };
  }

  async recordLogin(userId: string, at: Date, newPasswordHash?: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: at, ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}) },
    });
  }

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

  async revokeFamily(familyId: string, revokedAt: Date) {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt },
    });
  }
}
