import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CreatePlatformOrganizationDto,
  FilterPlatformOrganizationDto,
  PlatformOrganizationDto,
  UpdatePlatformOrganizationDto,
} from '../dto/platform-organization.dto';

export const PLATFORM_ORGANIZATIONS_SERVICE = Symbol('PLATFORM_ORGANIZATIONS_SERVICE');

/** Every organization, for the people who run the app: taking one on, suspending one. */
export interface IPlatformOrganizationsService {
  list(q: ListQuery<FilterPlatformOrganizationDto>): Promise<Paginated<PlatformOrganizationDto>>;
  get(id: string): Promise<PlatformOrganizationDto>;
  create(me: Principal, dto: CreatePlatformOrganizationDto): Promise<PlatformOrganizationDto>;
  update(id: string, dto: UpdatePlatformOrganizationDto): Promise<PlatformOrganizationDto>;
}
