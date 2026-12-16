import type { Prisma } from '../../../generated/prisma';
import type { Db } from '../../../database/prisma.service';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

/** A user as the API shows it: never the password hash. */
export interface UserView {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  isAdmin: boolean;
  locale: string;
  mobile: string | null;
  /** Two-step sign-in is on. */
  twoFactor: boolean;
  role: { id: string; name: string } | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserFilter {
  search?: string;
  roleId?: string;
  isActive?: boolean;
  skip: number;
  take: number;
}

export interface NewUser {
  email: string;
  name: string;
  passwordHash: string;
  roleId: string | null;
  locale: string;
  mobile: string | null;
}

export type UserChanges = Partial<Omit<NewUser, 'email'>> & { isActive?: boolean };

export interface IUsersRepository {
  findPage(q: UserFilter, db?: Db): Promise<{ rows: UserView[]; total: number }>;
  /** Dropdown rows (id + label), the `ids` given first. */
  lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string; email: string }[]; total: number }>;
  findById(id: string, db?: Db): Promise<UserView | null>;
  emailTaken(email: string, db?: Db): Promise<boolean>;
  /** Someone (other than `exceptId`) has this mobile. */
  mobileTaken(mobile: string, exceptId?: string, db?: Db): Promise<boolean>;
  roleExists(roleId: string, db?: Db): Promise<boolean>;
  defaultRoleId(db?: Db): Promise<string | null>;
  create(data: NewUser, db?: Db): Promise<UserView>;
  update(id: string, data: UserChanges, db?: Db): Promise<UserView>;
  delete(id: string, db?: Db): Promise<void>;
  /** Signs the person out everywhere (after a password change or deactivation). */
  revokeSessions(userId: string, at: Date, db?: Db): Promise<void>;
  /** Their two-step sign-in off, recovery codes gone (a lost phone). */
  turnOffTwoFactor(userId: string, db?: Db): Promise<void>;
}

export type UserRow = Prisma.UserGetPayload<{
  include: { role: { select: { id: true; name: true } } };
}>;
