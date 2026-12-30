import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { hashPassword } from '@rawasi/server';
import { paginated } from '@rawasi/shared';
import type { ListQuery, UuidLookupQueryDto } from '@rawasi/nest-common';
import { assertHolds, beyond, checkedOwn, heldKeys, type Actor } from '../../../common/authority';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { PERMISSION_KEYS } from '../../../common/permissions';
import { isUniqueViolation } from '../../../database/prisma-errors';
import { PrismaService, type Db } from '../../../database/prisma.service';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import type { CreateUserDto } from './dto/create-user.dto';
import type { FilterUserDto } from './dto/filter-user.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import type { SetUserAccessDto, UserAccessDto } from './dto/user-access.dto';
import type { UserResponseDto } from './dto/user-response.dto';
import {
  USERS_REPOSITORY,
  type IUsersRepository,
  type RoleKeys,
  type UserAccess,
  type UserChanges,
} from './interfaces/users.repository.interface';
import type { IUsersService } from './interfaces/users.service.interface';

@Injectable()
export class UsersService implements IUsersService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: IUsersRepository,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(q: ListQuery<FilterUserDto>) {
    const { rows, total } = await this.users.findPage({
      search: q.search,
      staffRoleId: q.staffRoleId,
      isActive: q.isActive,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<UserResponseDto>(rows, total, q.page, q.limit);
  }

  async lookup(q: ListQuery<UuidLookupQueryDto>) {
    const { rows, total } = await this.users.lookup({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<UserResponseDto> {
    const user = await this.users.findById(id);
    if (!user) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'User not found');
    return user;
  }

  async create(dto: CreateUserDto, actor: Actor): Promise<UserResponseDto> {
    if (await this.users.emailTaken(dto.email)) throw this.emailTaken();
    if (dto.mobile && (await this.users.mobileTaken(dto.mobile))) throw this.mobileTaken();
    const roleId = dto.staffRoleId ?? null;
    if (roleId) assertHolds(actor, (await this.role(roleId)).permissions, 'staffRoleId');
    let made: UserResponseDto;
    try {
      made = await this.users.create({
        email: dto.email,
        name: dto.name,
        passwordHash: await hashPassword(dto.password),
        roleId,
        locale: dto.locale ?? 'ar',
        mobile: dto.mobile ?? null,
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw await this.whichTaken(dto.mobile);
      throw e;
    }
    // rawasi:feature audit
    await this.log('created', null, made);
    // rawasi:end audit
    return made;
  }

  async update(id: string, dto: UpdateUserDto, actor: Actor): Promise<UserResponseDto> {
    // rawasi:feature audit
    const before = await this.get(id);
    // rawasi:end audit
    if (id === actor.userId && actor.program)
      throw this.selfChange('A program does not change the account of its own person');
    if (id === actor.userId && (dto.isActive === false || dto.staffRoleId !== undefined))
      throw this.selfChange('You cannot deactivate yourself or change your own role');
    if (id !== actor.userId) {
      const access = await this.accessOf(id);
      this.assertNotAbove(actor, access);
      if (dto.staffRoleId !== undefined) {
        const role = dto.staffRoleId ? await this.role(dto.staffRoleId) : null;
        assertHolds(actor, held({ ...access, role }), 'staffRoleId');
      }
    }
    if (dto.mobile && (await this.users.mobileTaken(dto.mobile, id))) throw this.mobileTaken();
    const changes: UserChanges = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
      ...(dto.staffRoleId !== undefined ? { roleId: dto.staffRoleId } : {}),
      ...(dto.mobile !== undefined ? { mobile: dto.mobile } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.password !== undefined ? { passwordHash: await hashPassword(dto.password) } : {}),
    };
    const signOut = dto.password !== undefined || dto.isActive === false;
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.isActive === false) await this.assertAdminLeft(id, tx);
        if (dto.twoFactor === false) await this.users.turnOffTwoFactor(id, tx);
        const user = await this.users.update(id, changes, tx);
        if (signOut) await this.users.revokeSessions(id, this.now(), tx);
        // rawasi:feature audit
        await this.log('updated', before, user, tx);
        if (dto.password !== undefined)
          await this.audit.record(
            { ...entryOf(user), action: 'custom', description: 'password-reset' },
            tx,
          );
        // rawasi:end audit
        return user;
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw this.mobileTaken();
      throw e;
    }
  }

  async remove(id: string, actor: Actor): Promise<void> {
    if (id === actor.userId) throw this.selfChange('You cannot delete yourself');
    // rawasi:feature audit
    const before = await this.get(id);
    // rawasi:end audit
    this.assertNotAbove(actor, await this.accessOf(id));
    await this.prisma.$transaction(async (tx) => {
      await this.assertAdminLeft(id, tx);
      await this.users.delete(id, tx);
      // rawasi:feature audit
      await this.log('deleted', before, null, tx);
      // rawasi:end audit
    });
  }

  async access(id: string, actor: Actor): Promise<UserAccessDto> {
    const user = await this.get(id);
    const access = await this.accessOf(id);
    return {
      id,
      name: user.name,
      email: user.email,
      isAdmin: access.isAdmin,
      staffRole: access.role,
      granted: access.granted,
      denied: access.denied,
      permissions: held(access),
      grantable: PERMISSION_KEYS.filter((k) => actor.isAdmin || actor.permissions.includes(k)),
      locked: id === actor.userId ? 'self' : isAbove(actor, access) ? 'above' : null,
    };
  }

  async setAccess(id: string, dto: SetUserAccessDto, actor: Actor): Promise<UserAccessDto> {
    if (id === actor.userId) throw this.selfChange('You cannot change your own permissions');
    const { granted, denied } = checkedOwn(dto);
    // rawasi:feature audit
    const person = await this.get(id);
    // rawasi:end audit
    await this.prisma.$transaction(async (tx) => {
      const before = await this.accessOf(id, tx);
      this.assertNotAbove(actor, before);
      if (dto.isAdmin && !actor.isAdmin)
        throw AppError.of(
          HttpStatus.FORBIDDEN,
          ERROR_CODES.PERMISSION_NOT_YOURS,
          'Only an administrator makes another',
          { field: 'isAdmin' },
        );
      const role = dto.staffRoleId ? await this.role(dto.staffRoleId, tx) : null;
      const after: UserAccess = { isAdmin: dto.isAdmin, role, granted, denied };
      // What they hold after it, and each key given outright: one also taken now could be let
      // through later by someone who only removes the taking.
      assertHolds(actor, [...held(after), ...granted], 'granted');
      if (before.isAdmin && !dto.isAdmin) await this.assertAdminLeft(id, tx);
      await this.users.setAccess(
        id,
        { isAdmin: dto.isAdmin, roleId: role?.id ?? null, granted, denied },
        tx,
      );
      // rawasi:feature audit
      await this.audit.record(
        { ...entryOf(person), action: 'updated', before: logged(before), after: logged(after) },
        tx,
      );
      // rawasi:end audit
    });
    return this.access(id, actor);
  }

  // rawasi:feature audit

  private log(
    action: 'created' | 'updated' | 'deleted',
    before: UserResponseDto | null,
    after: UserResponseDto | null,
    tx?: Db,
  ) {
    const own = (u: UserResponseDto) => ({
      name: u.name,
      email: u.email,
      mobile: u.mobile,
      locale: u.locale,
      isActive: u.isActive,
      staffRole: u.staffRole?.name ?? null,
      twoFactor: u.twoFactor,
    });
    return this.audit.record(
      {
        ...entryOf((after ?? before)!),
        action,
        before: before && own(before),
        after: after && own(after),
      },
      tx,
    );
  }
  // rawasi:end audit

  private async accessOf(id: string, db?: Db): Promise<UserAccess> {
    const access = await this.users.findAccess(id, db);
    if (!access) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'User not found');
    return access;
  }

  private assertNotAbove(actor: Actor, access: UserAccess): void {
    if (isAbove(actor, access))
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.USER_ABOVE_YOU,
        'They may do more than you: only someone who holds as much may change them',
      );
  }

  /** Someone who may do everything and can sign in is left without this person. */
  private async assertAdminLeft(id: string, tx: Db): Promise<void> {
    if (!(await this.accessOf(id, tx)).isAdmin) return;
    if ((await this.users.otherAdmins(id, tx)) === 0)
      throw AppError.conflict(ERROR_CODES.LAST_ADMIN, 'This is the last administrator');
  }

  private async role(roleId: string, db?: Db): Promise<RoleKeys> {
    const role = await this.users.findRole(roleId, db);
    if (!role)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Staff role not found', {
        field: 'staffRoleId',
      });
    return role;
  }

  private emailTaken() {
    return AppError.conflict(ERROR_CODES.USER_EMAIL_TAKEN, 'This email is already used', 'email');
  }

  private mobileTaken() {
    return AppError.conflict(
      ERROR_CODES.USER_MOBILE_TAKEN,
      'This mobile is already used',
      'mobile',
    );
  }

  /** Two adds racing past the checks: whichever value the other one took. */
  private async whichTaken(mobile?: string) {
    return mobile && (await this.users.mobileTaken(mobile))
      ? this.mobileTaken()
      : this.emailTaken();
  }

  private selfChange(message: string) {
    return AppError.of(HttpStatus.CONFLICT, ERROR_CODES.USER_SELF_CHANGE, message);
  }
}

const held = (a: UserAccess) =>
  heldKeys({ role: a.role?.permissions ?? [], granted: a.granted, denied: a.denied });

/** They may do something the actor may not. */
const isAbove = (actor: Actor, a: UserAccess) =>
  a.isAdmin ? !actor.isAdmin : beyond(actor, held(a)).length > 0;

// rawasi:feature audit

const entryOf = (u: UserResponseDto) => ({
  entityType: 'users',
  entityId: u.id,
  description: u.name,
});

/** As the activity log keeps it. */
const logged = (a: UserAccess) => ({
  isAdmin: a.isAdmin,
  staffRole: a.role?.name ?? null,
  granted: a.granted,
  denied: a.denied,
});
// rawasi:end audit
