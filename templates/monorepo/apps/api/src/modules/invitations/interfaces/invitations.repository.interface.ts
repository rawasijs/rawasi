import type { Db } from '../../../database/prisma.service';

export const INVITATIONS_REPOSITORY = Symbol('INVITATIONS_REPOSITORY');

/** An invitation as the API shows it: never its token. */
export interface InvitationRow {
  id: string;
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
  email: string;
  roleId: string | null;
  locale: string;
  tokenHash: string;
  invitedById: string | null;
  expiresAt: Date;
}

export interface IInvitationsRepository {
  findPage(q: {
    search?: string;
    skip: number;
    take: number;
  }): Promise<{ rows: InvitationRow[]; total: number }>;
  findById(id: string): Promise<InvitationRow | null>;
  /** The invitation behind a link that still works. */
  findUsable(tokenHash: string, now: Date): Promise<InvitationRow | null>;
  /** One per email: inviting again replaces the earlier one (its link stops working). */
  upsert(data: NewInvitation): Promise<InvitationRow>;
  /** A new link: the old one stops working. */
  renew(
    id: string,
    data: Pick<NewInvitation, 'tokenHash' | 'invitedById' | 'expiresAt'>,
  ): Promise<InvitationRow>;
  markSent(id: string, at: Date): Promise<InvitationRow>;
  /** False when it was not there. */
  delete(id: string): Promise<boolean>;
  /** Takes it out as it is accepted: true for the one request that did it. */
  consume(id: string, tokenHash: string, db?: Db): Promise<boolean>;
}
