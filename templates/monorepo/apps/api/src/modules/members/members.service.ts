import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import {
  checkGrantable,
  checkRemoval,
  checkRoleChange,
  memberPermissions,
  type OrganizationContext,
} from '@rawasi/nest-organizations';
import { paginated } from '@rawasi/shared';
import { checkedOwn, heldKeys } from '../../common/authority';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { actorIn } from '../../common/organization';
import { ORGANIZATION_KEYS } from '../../common/permissions';
import { PrismaService } from '../../database/prisma.service';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import type {
  ChangeMemberRoleDto,
  FilterMemberDto,
  MemberAccessDto,
  MemberResponseDto,
  SetMemberAccessDto,
} from './dto/member.dto';
import {
  MEMBERS_REPOSITORY,
  type IMembersRepository,
  type MemberAccess,
} from './interfaces/members.repository.interface';
import type { IMembersService } from './interfaces/members.service.interface';

const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Member not found');

/** What a member may do in the organization: an owner everything. */
const held = (a: MemberAccess) =>
  memberPermissions(
    {
      isOwner: a.role.isOwner,
      permissions: heldKeys({
        role: a.role.permissions,
        granted: a.granted,
        denied: a.denied,
      }),
    },
    ORGANIZATION_KEYS,
  );

/** The member may do something there the one changing them may not (the app's staff act on all). */
const isAbove = (organization: OrganizationContext, a: MemberAccess) =>
  organization.roleId !== null && held(a).some((k) => !organization.permissions.includes(k));

/**
 * An organization's people: their role there, and removing them. The owners' rules hold (an
 * owner touched only by an owner, the last owner kept, nobody changing their own role), changes
 * to owners wait for one another, and nobody gives a key they do not hold, by a role or outright.
 */
@Injectable()
export class MembersService implements IMembersService {
  constructor(
    @Inject(MEMBERS_REPOSITORY) private readonly members: IMembersRepository,
    private readonly prisma: PrismaService,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(organizationId: string, q: ListQuery<FilterMemberDto>) {
    const { rows, total } = await this.members.findPage(organizationId, {
      search: q.search,
      roleId: q.roleId,
      teamId: q.teamId,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async lookup(organizationId: string, q: ListQuery<LookupQueryDto>) {
    const { rows, total } = await this.members.lookup(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(organizationId: string, id: string): Promise<MemberResponseDto> {
    const member = await this.members.findById(organizationId, id);
    if (!member) throw notFound();
    return member;
  }

  async changeRole(
    organization: OrganizationContext,
    me: Principal,
    id: string,
    dto: ChangeMemberRoleDto,
  ) {
    const actor = actorIn(organization, me);
    await this.prisma.$transaction(async (tx) => {
      await this.members.lock(organization.id, tx);
      const member = await this.members.findById(organization.id, id, tx);
      if (!member) throw notFound();
      const role = await this.members.findRole(organization.id, dto.roleId, tx);
      if (!role)
        throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Role not found', {
          field: 'roleId',
        });
      if (role.id === member.role.id) return;
      checkRoleChange({
        actor,
        member: { userId: member.userId, isOwner: member.role.isOwner },
        toOwner: role.isOwner,
        owners: await this.members.countOwners(organization.id, tx),
      });
      if (!actor.isOperator)
        checkGrantable(
          role.isOwner ? ORGANIZATION_KEYS : role.permissions,
          organization.permissions,
        );
      await this.members.setRole(organization.id, id, role.id, tx);
      // rawasi:feature audit
      await this.audit.record(
        {
          entityType: 'members',
          entityId: id,
          action: 'updated',
          description: `${member.name}: ${member.role.name} → ${role.name}`,
          before: { role: member.role.name },
          after: { role: role.name },
          scopeId: organization.id,
        },
        tx,
      );
      // rawasi:end audit
    });
    return this.get(organization.id, id);
  }

  async access(
    organization: OrganizationContext,
    me: Principal,
    id: string,
  ): Promise<MemberAccessDto> {
    const [member, access] = await Promise.all([
      this.get(organization.id, id),
      this.members.findAccess(organization.id, id),
    ]);
    if (!access) throw notFound();
    const actor = actorIn(organization, me);
    return {
      id,
      name: member.name,
      email: member.email,
      role: access.role.isOwner
        ? { ...access.role, permissions: [...ORGANIZATION_KEYS] }
        : access.role,
      granted: access.granted,
      denied: access.denied,
      permissions: held(access),
      grantable: actor.isOperator ? [...ORGANIZATION_KEYS] : [...organization.permissions],
      locked:
        access.userId === me.userId
          ? 'self'
          : access.role.isOwner && !actor.isOwner && !actor.isOperator
            ? 'owner'
            : isAbove(organization, access)
              ? 'above'
              : null,
    };
  }

  async setAccess(
    organization: OrganizationContext,
    me: Principal,
    id: string,
    dto: SetMemberAccessDto,
  ): Promise<MemberAccessDto> {
    const own = checkedOwn(dto, ORGANIZATION_KEYS);
    const actor = actorIn(organization, me);
    await this.prisma.$transaction(async (tx) => {
      await this.members.lock(organization.id, tx);
      const before = await this.members.findAccess(organization.id, id, tx);
      if (!before) throw notFound();
      const role = await this.members.findRole(organization.id, dto.roleId, tx);
      if (!role)
        throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Role not found', {
          field: 'roleId',
        });
      checkRoleChange({
        actor,
        member: { userId: before.userId, isOwner: before.role.isOwner },
        toOwner: role.isOwner,
        owners: await this.members.countOwners(organization.id, tx),
      });
      if (isAbove(organization, before))
        throw AppError.of(
          HttpStatus.FORBIDDEN,
          ERROR_CODES.USER_ABOVE_YOU,
          'They may do more than you: only someone who holds as much may change them',
        );
      // An owner holds everything: nothing to give them or take from them.
      const after: MemberAccess = {
        userId: before.userId,
        role,
        ...(role.isOwner ? { granted: [], denied: [] } : own),
      };
      // What they hold after it, and each key given outright: one also taken now could be let
      // through later by someone who only removes the taking.
      if (!actor.isOperator)
        checkGrantable([...held(after), ...after.granted], organization.permissions);
      await this.members.setAccess(
        organization.id,
        id,
        { roleId: role.id, granted: after.granted, denied: after.denied },
        tx,
      );
      // rawasi:feature audit
      const logged = (a: MemberAccess) => ({
        role: a.role.name,
        granted: a.granted,
        denied: a.denied,
      });
      const member = await this.members.findById(organization.id, id, tx);
      await this.audit.record(
        {
          entityType: 'members',
          entityId: id,
          action: 'updated',
          description: member?.name,
          before: logged(before),
          after: logged(after),
          scopeId: organization.id,
        },
        tx,
      );
      // rawasi:end audit
    });
    return this.access(organization, me, id);
  }

  async remove(organization: OrganizationContext, me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.members.lock(organization.id, tx);
      const member = await this.members.findById(organization.id, id, tx);
      if (!member) throw notFound();
      checkRemoval({
        actor: actorIn(organization, me),
        member: { userId: member.userId, isOwner: member.role.isOwner },
        owners: await this.members.countOwners(organization.id, tx),
      });
      await this.members.delete(organization.id, id, tx);
      // rawasi:feature audit
      await this.audit.record(
        {
          entityType: 'members',
          entityId: id,
          action: 'deleted',
          description: member.name,
          before: { name: member.name, email: member.email, role: member.role.name },
          scopeId: organization.id,
        },
        tx,
      );
      // rawasi:end audit
    });
  }
}
