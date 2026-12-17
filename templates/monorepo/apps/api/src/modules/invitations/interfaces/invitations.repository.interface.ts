import type { Db } from '../../../database/prisma.service';

export const INVITATIONS_REPOSITORY = Symbol('INVITATIONS_REPOSITORY');

/** An invitation as the API shows it: never its token. */
export interface InvitationRow {
  id: string;
  organizationId: string;
  organization: { id: string; name: string };
  email: string;
  locale: string;
  roleId: string | null;
  role: { id: string; name: string } | null;
  invitedBy: { id: string; name: string } | null;
  sentAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

export interface NewInvitation {
  organizationId: string;
  email: string;
  roleId: string | null;
  locale: string;
  tokenHash: string;
  invitedById: string | null;
  expiresAt: Date;
}

/** A role of the organization, as the rules need it. */
export interface InvitedRole {
  id: string;
  isOwner: boolean;
  permissions: string[];
}

export interface NewAccount {
  email: string;
  name: string;
  passwordHash: string;
  locale: string;
  mobile: string | null;
}

export interface IInvitationsRepository {
  findPage(
    organizationId: string,
    q: { search?: string; skip: number; take: number },
  ): Promise<{ rows: InvitationRow[]; total: number }>;
  findById(organizationId: string, id: string): Promise<InvitationRow | null>;
  /** The invitation behind a link that still works, in whichever organization. */
  findUsable(tokenHash: string, now: Date): Promise<InvitationRow | null>;
  /** One per organization and email: inviting again replaces the earlier one. */
  upsert(data: NewInvitation): Promise<InvitationRow>;
  /** A new link: the old one stops working. */
  renew(
    id: string,
    data: Pick<NewInvitation, 'tokenHash' | 'invitedById' | 'expiresAt'>,
  ): Promise<InvitationRow>;
  markSent(id: string, at: Date): Promise<InvitationRow>;
  /** False when it was not there. */
  delete(organizationId: string, id: string): Promise<boolean>;
  /** Takes it out as it is accepted: true for the one request that did it. */
  consume(id: string, tokenHash: string, db?: Db): Promise<boolean>;
  /** The organization's seats: its members and the invitations still open (but `exceptEmail`'s). */
  seats(organizationId: string, now: Date, exceptEmail: string): Promise<number>;
  findRole(organizationId: string, roleId: string): Promise<InvitedRole | null>;
  defaultRole(organizationId: string, db?: Db): Promise<InvitedRole | null>;
  /** The account that signs in with this email, if any. */
  findAccount(email: string, db?: Db): Promise<{ id: string } | null>;
  isMember(organizationId: string, userId: string, db?: Db): Promise<boolean>;
  mobileTaken(mobile: string): Promise<boolean>;
  createAccount(data: NewAccount, db?: Db): Promise<{ id: string }>;
  addMembership(organizationId: string, userId: string, roleId: string, db?: Db): Promise<void>;
}
