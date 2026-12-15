import type { OtpRecord, OtpStore, RefreshTokenRecord, RefreshTokenStore } from '@rawasi/nest-auth';
import type { Db } from './db';

export class PrismaRefreshTokenStore implements RefreshTokenStore {
  constructor(private readonly db: Db) {}

  async insert(r: RefreshTokenRecord): Promise<void> {
    await this.db.refreshToken.create({ data: r });
  }

  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.db.refreshToken.findUnique({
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
  async markUsed(id: string, usedAt: Date): Promise<boolean> {
    const res = await this.db.refreshToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt },
    });
    return res.count === 1;
  }

  async revokeFamily(familyId: string, revokedAt: Date): Promise<void> {
    await this.db.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt },
    });
  }

  /** Housekeeping job: tokens past expiry are useless. */
  async deleteExpired(before: Date): Promise<number> {
    return (await this.db.refreshToken.deleteMany({ where: { expiresAt: { lt: before } } })).count;
  }
}

export class PrismaOtpStore implements OtpStore {
  constructor(private readonly db: Db) {}

  async insert(r: OtpRecord): Promise<void> {
    await this.db.otpChallenge.create({ data: r });
  }

  findLatest(destination: string, purpose: string): Promise<OtpRecord | null> {
    return this.db.otpChallenge.findFirst({
      where: { destination, purpose, consumedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async incrementAttempts(id: string): Promise<number> {
    return (
      await this.db.otpChallenge.update({
        where: { id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      })
    ).attempts;
  }

  async consume(id: string, at: Date): Promise<boolean> {
    return (
      (
        await this.db.otpChallenge.updateMany({
          where: { id, consumedAt: null },
          data: { consumedAt: at },
        })
      ).count === 1
    );
  }

  countSince(destination: string, since: Date): Promise<number> {
    return this.db.otpChallenge.count({ where: { destination, createdAt: { gte: since } } });
  }
}
