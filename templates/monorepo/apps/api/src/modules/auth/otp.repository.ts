import { Injectable } from '@nestjs/common';
import type { OtpRecord } from '@rawasi/nest-auth';
import { PrismaService } from '../../database/prisma.service';
import type { IOtpRepository } from './interfaces/otp.repository.interface';

/** One-time codes (a password reset): only their hashes. */
@Injectable()
export class OtpRepository implements IOtpRepository {
  constructor(private readonly prisma: PrismaService) {}

  async insert(r: OtpRecord) {
    await this.prisma.otpChallenge.create({ data: r });
  }

  findLatest(destination: string, purpose: string) {
    return this.prisma.otpChallenge.findFirst({
      where: { destination, purpose, consumedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async incrementAttempts(id: string) {
    return (
      await this.prisma.otpChallenge.update({
        where: { id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      })
    ).attempts;
  }

  async consume(id: string, at: Date) {
    const { count } = await this.prisma.otpChallenge.updateMany({
      where: { id, consumedAt: null },
      data: { consumedAt: at },
    });
    return count === 1;
  }

  countSince(destination: string, since: Date) {
    return this.prisma.otpChallenge.count({ where: { destination, createdAt: { gte: since } } });
  }
}
