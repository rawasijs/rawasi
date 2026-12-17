import { HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery } from '@rawasi/nest-common';
import {
  checkGrantable,
  checkMemberLimit,
  checkNewMember,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
import { Notifier } from '@rawasi/notify';
import { generateToken, hashPassword, hashToken } from '@rawasi/server';
import { formatDate, isLocale, paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { actorIn } from '../../common/organization';
import { ORGANIZATION_KEYS } from '../../common/permissions';
import { LIMITS, PLAN_LIMITS, type PlanLimits } from '../../common/plan-limits';
import { ENV, type Env } from '../../config/env';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { TEMPLATES } from '../../notify/templates';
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
  type InvitedRole,
} from './interfaces/invitations.repository.interface';
import type { IInvitationsService } from './interfaces/invitations.service.interface';

/** How long an invitation's link works. */
export const INVITATION_DAYS = 7;

const invalid = () =>
  AppError.notFound(
    ERROR_CODES.INVITATION_INVALID,
    'This invitation link is wrong, used or expired: ask for a new one',
  );
const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Invitation not found');

/**
 * Invitations to an organization, by email: a one-time link (only its hash is kept). Someone new
 * writes their name and password there; someone who signs in with that email already just joins.
 * The invitation's role (or the organization's default) is given on joining; nobody invites with
 * a role holding keys they do not hold, only an owner invites an owner, and the plan's members
 * limit counts open invitations too. The web app opens the link at `APP_URL/invite#<token>`:
 * after `#`, so the token never reaches a server's logs.
 */
@Injectable()
export class InvitationsService implements IInvitationsService {
  constructor(
    @Inject(INVITATIONS_REPOSITORY) private readonly invitations: IInvitationsRepository,
    private readonly notifier: Notifier,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    @Optional() @Inject(PLAN_LIMITS) private readonly limits?: PlanLimits,
  ) {}

  async list(organizationId: string, q: ListQuery<FilterInvitationDto>) {
    const { rows, total } = await this.invitations.findPage(organizationId, {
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

  async invite(
    organization: OrganizationContext,
    me: Principal,
    dto: CreateInvitationDto,
  ): Promise<InvitationResponseDto> {
    const role = await this.roleFor(organization.id, dto.roleId);
    const account = await this.invitations.findAccount(dto.email);
    await this.checkInvite(organization, me, role, account);
    checkMemberLimit(
      await this.invitations.seats(organization.id, this.now(), dto.email),
      await this.limits?.limitOf(organization.id, LIMITS.members),
    );
    const token = generateToken('inv');
    const row = await this.invitations.upsert({
      organizationId: organization.id,
      email: dto.email,
      roleId: dto.roleId ?? null,
      locale: dto.locale ?? 'ar',
      tokenHash: hashToken(token),
      invitedById: me.userId,
      expiresAt: this.expiry(),
    });
    return this.send(row, token);
  }

  async resend(organization: OrganizationContext, me: Principal, id: string) {
    const existing = await this.invitations.findById(organization.id, id);
    if (!existing) throw notFound();
    const role = await this.roleFor(organization.id, existing.roleId ?? undefined);
    await this.checkInvite(
      organization,
      me,
      role,
      await this.invitations.findAccount(existing.email),
    );
    const token = generateToken('inv');
    const row = await this.invitations.renew(id, {
      tokenHash: hashToken(token),
      invitedById: me.userId,
      expiresAt: this.expiry(),
    });
    return this.send(row, token);
  }

  async cancel(organizationId: string, id: string): Promise<void> {
    if (!(await this.invitations.delete(organizationId, id))) throw notFound();
  }

  async preview(token: string): Promise<InvitationPreviewDto> {
    const row = await this.invitations.findUsable(hashToken(token), this.now());
    if (!row) throw invalid();
    return {
      email: row.email,
      organization: row.organization,
      expiresAt: row.expiresAt,
      hasAccount: (await this.invitations.findAccount(row.email)) !== null,
    };
  }

  async accept(dto: AcceptInvitationDto): Promise<AcceptedInvitationDto> {
    const tokenHash = hashToken(dto.token);
    const row = await this.invitations.findUsable(tokenHash, this.now());
    if (!row) throw invalid();
    const existing = await this.invitations.findAccount(row.email);
    if (!existing) {
      if (!dto.name) throw missing('name');
      if (!dto.password) throw missing('password');
      if (dto.mobile && (await this.invitations.mobileTaken(dto.mobile))) throw mobileTaken();
    }
    const passwordHash = existing ? null : await hashPassword(dto.password!);
    try {
      await this.prisma.$transaction(async (tx) => {
        // Taken out first: of two requests with one link, only one joins.
        if (!(await this.invitations.consume(row.id, tokenHash, tx))) throw invalid();
        const roleId =
          row.roleId ?? (await this.invitations.defaultRole(row.organizationId, tx))?.id;
        if (!roleId) throw noDefaultRole();
        const userId =
          existing?.id ??
          (
            await this.invitations.createAccount(
              {
                email: row.email,
                name: dto.name!,
                passwordHash: passwordHash!,
                locale: row.locale,
                mobile: dto.mobile ?? null,
              },
              tx,
            )
          ).id;
        // Joined some other way in the meantime: the invitation is spent, nothing more to do.
        if (!(await this.invitations.isMember(row.organizationId, userId, tx)))
          await this.invitations.addMembership(row.organizationId, userId, roleId, tx);
      });
    } catch (e) {
      if (isUniqueViolation(e))
        throw dto.mobile && (await this.invitations.mobileTaken(dto.mobile))
          ? mobileTaken()
          : AppError.conflict(
              ERROR_CODES.USER_EMAIL_TAKEN,
              'Someone already signs in with this email: open the link again',
              'email',
            );
      throw e;
    }
    return { email: row.email, organization: row.organization, newAccount: !existing };
  }

  /** The invitation's role, or the organization's default one. */
  private async roleFor(organizationId: string, roleId?: string): Promise<InvitedRole> {
    if (roleId) {
      const role = await this.invitations.findRole(organizationId, roleId);
      if (!role)
        throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Role not found', {
          field: 'roleId',
        });
      return role;
    }
    const role = await this.invitations.defaultRole(organizationId);
    if (!role) throw noDefaultRole();
    return role;
  }

  /** Not a member already; only an owner brings in an owner; nobody gives more than they hold. */
  private async checkInvite(
    organization: OrganizationContext,
    me: Principal,
    role: InvitedRole,
    account: { id: string } | null,
  ) {
    const actor = actorIn(organization, me);
    checkNewMember({
      actor,
      toOwner: role.isOwner,
      isMember: account ? await this.invitations.isMember(organization.id, account.id) : false,
    });
    if (!actor.isOperator)
      checkGrantable(role.isOwner ? ORGANIZATION_KEYS : role.permissions, organization.permissions);
  }

  /** Emails the link; `sentAt` says whether it went out (if not, send it again). */
  private async send(row: InvitationRow, token: string): Promise<InvitationResponseDto> {
    const locale = isLocale(row.locale) ? row.locale : 'ar';
    const [delivery] = await this.notifier.notify({
      templateKey: TEMPLATES.invitation.key,
      recipient: { email: row.email, locale },
      vars: {
        app: this.env.APP_NAME,
        organization: row.organization.name,
        inviter: row.invitedBy?.name ?? row.organization.name,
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
}

const missing = (field: 'name' | 'password') =>
  AppError.of(
    HttpStatus.BAD_REQUEST,
    ERROR_CODES.VALIDATION_ERROR,
    `${field} is needed to make your account`,
    { field, meta: { rule: 'isNotEmpty' } },
  );
const mobileTaken = () =>
  AppError.conflict(ERROR_CODES.USER_MOBILE_TAKEN, 'This mobile is already used', 'mobile');
const noDefaultRole = () =>
  AppError.conflict(
    ERROR_CODES.ORGANIZATION_ROLE_PROTECTED,
    'This organization has no default role: name one',
  );
