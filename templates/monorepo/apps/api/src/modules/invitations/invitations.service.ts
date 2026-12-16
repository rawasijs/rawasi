import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Notifier } from '@rawasi/notify';
import type { ListQuery } from '@rawasi/nest-common';
import { generateToken, hashPassword, hashToken } from '@rawasi/server';
import { formatDate, isLocale, paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { TEMPLATES } from '../../notify/templates';
import {
  USERS_REPOSITORY,
  type IUsersRepository,
} from '../users/interfaces/users.repository.interface';
import type {
  AcceptInvitationDto,
  CreateInvitationDto,
  FilterInvitationDto,
} from './dto/invitation.dto';
import type {
  AcceptedInvitationDto,
  InvitationPreviewDto,
  InvitationResponseDto,
} from './dto/invitation-response.dto';
import {
  INVITATIONS_REPOSITORY,
  type IInvitationsRepository,
  type InvitationRow,
} from './interfaces/invitations.repository.interface';
import type { IInvitationsService } from './interfaces/invitations.service.interface';

/** How long an invitation's link works. */
export const INVITATION_DAYS = 7;

const invalid = () =>
  AppError.notFound(
    ERROR_CODES.INVITATION_INVALID,
    'This invitation link is wrong, used or expired: ask for a new one',
  );

/**
 * Invitations by email: a one-time link (only its hash is kept) where the invitee writes their
 * name and password, and is added with the role the invitation named. The web app opens the link
 * at `APP_URL/invite#<token>`: after `#`, so the token never reaches a server's logs.
 */
@Injectable()
export class InvitationsService implements IInvitationsService {
  constructor(
    @Inject(INVITATIONS_REPOSITORY) private readonly invitations: IInvitationsRepository,
    @Inject(USERS_REPOSITORY) private readonly users: IUsersRepository,
    private readonly notifier: Notifier,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(q: ListQuery<FilterInvitationDto>) {
    const { rows, total } = await this.invitations.findPage({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map((r) => this.toDto(r)),
      total,
      q.page,
      q.limit,
    );
  }

  async invite(dto: CreateInvitationDto, inviterId: string): Promise<InvitationResponseDto> {
    if (await this.users.emailTaken(dto.email)) throw this.emailTaken();
    if (dto.roleId && !(await this.users.roleExists(dto.roleId)))
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Role not found', {
        field: 'roleId',
      });
    const token = generateToken('inv');
    const row = await this.invitations.upsert({
      email: dto.email,
      roleId: dto.roleId ?? null,
      locale: dto.locale ?? 'ar',
      tokenHash: hashToken(token),
      invitedById: inviterId,
      expiresAt: this.expiry(),
    });
    return this.send(row, token);
  }

  async resend(id: string, inviterId: string): Promise<InvitationResponseDto> {
    const existing = await this.invitations.findById(id);
    if (!existing) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Invitation not found');
    if (await this.users.emailTaken(existing.email)) throw this.emailTaken();
    const token = generateToken('inv');
    const row = await this.invitations.renew(id, {
      tokenHash: hashToken(token),
      invitedById: inviterId,
      expiresAt: this.expiry(),
    });
    return this.send(row, token);
  }

  async cancel(id: string): Promise<void> {
    if (!(await this.invitations.delete(id)))
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Invitation not found');
  }

  async preview(token: string): Promise<InvitationPreviewDto> {
    const row = await this.invitations.findUsable(hashToken(token), this.now());
    if (!row) throw invalid();
    return { email: row.email, expiresAt: row.expiresAt };
  }

  async accept(dto: AcceptInvitationDto): Promise<AcceptedInvitationDto> {
    const tokenHash = hashToken(dto.token);
    const row = await this.invitations.findUsable(tokenHash, this.now());
    if (!row) throw invalid();
    if (await this.users.emailTaken(row.email)) throw this.emailTaken();
    if (dto.mobile && (await this.users.mobileTaken(dto.mobile))) throw this.mobileTaken();
    const roleId = row.roleId ?? (await this.users.defaultRoleId());
    const passwordHash = await hashPassword(dto.password);
    try {
      await this.prisma.$transaction(async (tx) => {
        // Taken out first: of two requests with one link, only one adds the person.
        if (!(await this.invitations.consume(row.id, tokenHash, tx))) throw invalid();
        await this.users.create(
          {
            email: row.email,
            name: dto.name,
            passwordHash,
            roleId,
            locale: row.locale,
            mobile: dto.mobile ?? null,
          },
          tx,
        );
      });
    } catch (e) {
      if (isUniqueViolation(e))
        throw dto.mobile && (await this.users.mobileTaken(dto.mobile))
          ? this.mobileTaken()
          : this.emailTaken();
      throw e;
    }
    return { email: row.email };
  }

  /** Emails the link; `sentAt` says whether it went out (if not, send it again). */
  private async send(row: InvitationRow, token: string): Promise<InvitationResponseDto> {
    const locale = isLocale(row.locale) ? row.locale : 'ar';
    const [delivery] = await this.notifier.notify({
      templateKey: TEMPLATES.invitation.key,
      recipient: { email: row.email, locale },
      vars: {
        app: this.env.APP_NAME,
        inviter: row.invitedBy?.name ?? this.env.APP_NAME,
        link: `${this.env.APP_URL.replace(/\/$/, '')}/invite#${token}`,
        expires: formatDate(row.expiresAt, locale),
      },
      channels: ['email'],
      subject: { type: 'invitation', id: row.id },
    });
    const sent =
      delivery?.status === 'sent' ? await this.invitations.markSent(row.id, this.now()) : row;
    return this.toDto(sent);
  }

  private toDto(r: InvitationRow): InvitationResponseDto {
    return {
      id: r.id,
      email: r.email,
      locale: r.locale,
      role: r.role,
      invitedBy: r.invitedBy,
      sentAt: r.sentAt,
      expiresAt: r.expiresAt,
      expired: r.expiresAt <= this.now(),
      createdAt: r.createdAt,
    };
  }

  private expiry() {
    return new Date(this.now().getTime() + INVITATION_DAYS * 86_400_000);
  }

  private emailTaken() {
    return AppError.conflict(
      ERROR_CODES.USER_EMAIL_TAKEN,
      'Someone already signs in with this email',
      'email',
    );
  }

  private mobileTaken() {
    return AppError.conflict(
      ERROR_CODES.USER_MOBILE_TAKEN,
      'This mobile is already used',
      'mobile',
    );
  }
}
