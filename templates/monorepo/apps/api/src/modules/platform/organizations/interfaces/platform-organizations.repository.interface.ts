import type { PlatformOrganizationDto } from '../dto/platform-organization.dto';

export const PLATFORM_ORGANIZATIONS_REPOSITORY = Symbol('PLATFORM_ORGANIZATIONS_REPOSITORY');

export type PlatformOrganizationView = PlatformOrganizationDto;

/** Every organization, across the app. */
export interface IPlatformOrganizationsRepository {
  findPage(q: {
    search?: string;
    isActive?: boolean;
    skip: number;
    take: number;
  }): Promise<{ rows: PlatformOrganizationView[]; total: number }>;
  findById(id: string): Promise<PlatformOrganizationView | null>;
  update(id: string, data: { name?: string; isActive?: boolean }): Promise<void>;
  /** The account that signs in with this email, if any. */
  findAccount(email: string): Promise<{ id: string } | null>;
}
