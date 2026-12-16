import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { OtpChallenges } from '@rawasi/nest-auth';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { hashPassword, verifyPassword } from '@rawasi/server';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { PrismaService } from '../../database/prisma.service';
import { AUTH_REPOSITORY, type IAuthRepository } from './interfaces/auth.repository.interface';
import type { IPasswordService, ResetDestination } from './interfaces/password.service.interface';
import { RESET_PURPOSE } from './jobs/send-reset-code.handler';
import { SEND_RESET_CODE } from './jobs/send-reset-code.job';

@Injectable()
export class PasswordService implements IPasswordService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repo: IAuthRepository,
    private readonly otp: OtpChallenges,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async forgot(to: ResetDestination): Promise<void> {
    const person = await this.repo.findContact(to);
    if (!person) return;
    await this.jobs.enqueue(
      SEND_RESET_CODE,
      { userId: person.id, via: 'email' in to ? 'email' : 'sms' },
      { dedupeKey: person.id },
    );
  }

  async reset(to: ResetDestination, code: string, password: string): Promise<void> {
    const destination = 'email' in to ? to.email : to.mobile;
    const checked = await this.otp.verify(destination, RESET_PURPOSE, code, this.now());
    if (!checked.ok)
      throw checked.reason === 'invalid'
        ? AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.OTP_INVALID, 'The code is wrong')
        : AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.OTP_EXPIRED, 'Ask for a new code');
    const person = await this.repo.findContact(to);
    if (!person)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.OTP_INVALID, 'The code is wrong');
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      await this.repo.setPassword(person.id, passwordHash, tx);
      await this.repo.endSessions(person.id, this.now(), null, tx);
    });
  }

  async change(
    userId: string,
    currentSessionId: string | null,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const current = await this.repo.findPasswordHash(userId);
    if (!current || !(await verifyPassword(currentPassword, current)))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CURRENT_PASSWORD_WRONG,
        'The current password is wrong',
        { field: 'currentPassword' },
      );
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await this.repo.setPassword(userId, passwordHash, tx);
      await this.repo.endSessions(userId, this.now(), currentSessionId, tx);
    });
  }
}
