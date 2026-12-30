import type { Db } from '../../../database/prisma.service';
import type { MemberResponseDto } from '../dto/member.dto';

export const MEMBERS_REPOSITORY = Symbol('MEMBERS_REPOSITORY');

export type MemberView = MemberResponseDto;

/** A role of the organization, as the rules need it. */
export interface MemberRole {
  id: string;
  name: string;
  isOwner: boolean;
  permissions: string[];
}

/** What a member's permissions are made of, as kept. */
export interface MemberAccess {
  userId: string;
  role: MemberRole;
  granted: string[];
  denied: string[];
}

/** Every query is inside one organization. */
export interface IMembersRepository {
  findPage(
    organizationId: string,
    q: { search?: string; roleId?: string; teamId?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: MemberView[]; total: number }>;
  /** Members by the person's id, the `ids` (people) given first. */
  lookup(
    organizationId: string,
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string; email: string }[]; total: number }>;
  findById(organizationId: string, id: string, db?: Db): Promise<MemberView | null>;
  findRole(organizationId: string, roleId: string, db?: Db): Promise<MemberRole | null>;
  countOwners(organizationId: string, db?: Db): Promise<number>;
  /** Holds the organization until the transaction ends (`lockOrganization`). */
  lock(organizationId: string, db: Db): Promise<void>;
  findAccess(organizationId: string, id: string, db?: Db): Promise<MemberAccess | null>;
  setAccess(
    organizationId: string,
    id: string,
    data: { roleId: string; granted: string[]; denied: string[] },
    db: Db,
  ): Promise<void>;
  setRole(organizationId: string, id: string, roleId: string, db?: Db): Promise<void>;
  delete(organizationId: string, id: string, db?: Db): Promise<void>;
}
