import type { Paginated } from '@rawasi/shared';
import type { ListQuery, UuidLookupQueryDto } from '@rawasi/nest-common';
import type { CreateUserDto } from '../dto/create-user.dto';
import type { FilterUserDto } from '../dto/filter-user.dto';
import type { UpdateUserDto } from '../dto/update-user.dto';
import type { Actor } from '../../../../common/authority';
import type { SetUserAccessDto, UserAccessDto } from '../dto/user-access.dto';
import type { UserLookupDto, UserResponseDto } from '../dto/user-response.dto';

export const USERS_SERVICE = Symbol('USERS_SERVICE');

export interface IUsersService {
  list(q: ListQuery<FilterUserDto>): Promise<Paginated<UserResponseDto>>;
  lookup(q: ListQuery<UuidLookupQueryDto>): Promise<Paginated<UserLookupDto>>;
  get(id: string): Promise<UserResponseDto>;
  /** `actor`: who is adding them (nobody gives a role holding more than they hold). */
  create(dto: CreateUserDto, actor: Actor): Promise<UserResponseDto>;
  /**
   * Nobody deactivates or deletes themselves, nor changes someone who may do more than they do
   * (a new password would hand them that person's permissions).
   */
  update(id: string, dto: UpdateUserDto, actor: Actor): Promise<UserResponseDto>;
  remove(id: string, actor: Actor): Promise<void>;
  /** What a person may do and why: their role, what was given to them and taken from them. */
  access(id: string, actor: Actor): Promise<UserAccessDto>;
  setAccess(id: string, dto: SetUserAccessDto, actor: Actor): Promise<UserAccessDto>;
}
