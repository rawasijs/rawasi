import type { Paginated } from '@rawasi/shared';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import type { CreateUserDto } from '../dto/create-user.dto';
import type { FilterUserDto } from '../dto/filter-user.dto';
import type { UpdateUserDto } from '../dto/update-user.dto';
import type { UserLookupDto, UserResponseDto } from '../dto/user-response.dto';

export const USERS_SERVICE = Symbol('USERS_SERVICE');

export interface IUsersService {
  list(q: ListQuery<FilterUserDto>): Promise<Paginated<UserResponseDto>>;
  lookup(q: ListQuery<LookupQueryDto>): Promise<Paginated<UserLookupDto>>;
  get(id: string): Promise<UserResponseDto>;
  create(dto: CreateUserDto): Promise<UserResponseDto>;
  /** `actorId`: who is changing it (nobody deactivates or deletes themselves). */
  update(id: string, dto: UpdateUserDto, actorId: string): Promise<UserResponseDto>;
  remove(id: string, actorId: string): Promise<void>;
}
