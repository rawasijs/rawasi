import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { hashPassword } from '@rawasi/server';
import { paginated } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import type { CreateUserDto } from './dto/create-user.dto';
import type { FilterUserDto } from './dto/filter-user.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import type { UserResponseDto } from './dto/user-response.dto';
import {
  USERS_REPOSITORY,
  type IUsersRepository,
  type UserChanges,
} from './interfaces/users.repository.interface';
import type { IUsersService } from './interfaces/users.service.interface';

@Injectable()
export class UsersService implements IUsersService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: IUsersRepository,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(q: ListQuery<FilterUserDto>) {
    const { rows, total } = await this.users.findPage({
      search: q.search,
      roleId: q.roleId,
      isActive: q.isActive,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<UserResponseDto>(rows, total, q.page, q.limit);
  }

  async lookup(q: ListQuery<LookupQueryDto>) {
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

  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    if (await this.users.emailTaken(dto.email)) throw this.emailTaken();
    const roleId = dto.roleId ?? (await this.users.defaultRoleId());
    if (roleId) await this.assertRole(roleId);
    try {
      return await this.users.create({
        email: dto.email,
        name: dto.name,
        passwordHash: await hashPassword(dto.password),
        roleId,
        locale: dto.locale ?? 'ar',
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw this.emailTaken();
      throw e;
    }
  }

  async update(id: string, dto: UpdateUserDto, actorId: string): Promise<UserResponseDto> {
    await this.get(id);
    if (id === actorId && (dto.isActive === false || dto.roleId !== undefined))
      throw this.selfChange('You cannot deactivate yourself or change your own role');
    if (dto.roleId) await this.assertRole(dto.roleId);
    const changes: UserChanges = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
      ...(dto.roleId !== undefined ? { roleId: dto.roleId } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.password !== undefined ? { passwordHash: await hashPassword(dto.password) } : {}),
    };
    const signOut = dto.password !== undefined || dto.isActive === false;
    return this.prisma.$transaction(async (tx) => {
      const user = await this.users.update(id, changes, tx);
      if (signOut) await this.users.revokeSessions(id, this.now(), tx);
      return user;
    });
  }

  async remove(id: string, actorId: string): Promise<void> {
    if (id === actorId) throw this.selfChange('You cannot delete yourself');
    await this.get(id);
    await this.users.delete(id);
  }

  private async assertRole(roleId: string): Promise<void> {
    if (!(await this.users.roleExists(roleId)))
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Role not found', {
        field: 'roleId',
      });
  }

  private emailTaken() {
    return AppError.conflict(ERROR_CODES.USER_EMAIL_TAKEN, 'This email is already used', 'email');
  }

  private selfChange(message: string) {
    return AppError.of(HttpStatus.CONFLICT, ERROR_CODES.USER_SELF_CHANGE, message);
  }
}
