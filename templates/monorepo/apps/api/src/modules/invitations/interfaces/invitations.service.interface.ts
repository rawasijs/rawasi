import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery } from '@rawasi/nest-common';
import type { OrganizationContext } from '@rawasi/nest-organizations';
import type { Paginated } from '@rawasi/shared';
import type {
  AcceptInvitationDto,
  CreateInvitationDto,
  FilterInvitationDto,
} from '../dto/invitation.dto';
import type {
  AcceptedInvitationDto,
  InvitationPreviewDto,
  InvitationResponseDto,
} from '../dto/invitation-response.dto';

export const INVITATIONS_SERVICE = Symbol('INVITATIONS_SERVICE');

/** Invitations to the organization a request acts in, and the link's two public steps. */
export interface IInvitationsService {
  list(
    organizationId: string,
    q: ListQuery<FilterInvitationDto>,
  ): Promise<Paginated<InvitationResponseDto>>;
  /** Emails a one-time link; the inviter is named in it. */
  invite(
    organization: OrganizationContext,
    me: Principal,
    dto: CreateInvitationDto,
  ): Promise<InvitationResponseDto>;
  /** A new link by email (the old one stops working), valid for the full time again. */
  resend(
    organization: OrganizationContext,
    me: Principal,
    id: string,
  ): Promise<InvitationResponseDto>;
  cancel(organizationId: string, id: string): Promise<void>;
  /** Whose invitation a link is, to which organization, while it works. */
  preview(token: string): Promise<InvitationPreviewDto>;
  /** Joins the organization (a new account with a name and password, or the existing one). */
  accept(dto: AcceptInvitationDto): Promise<AcceptedInvitationDto>;
}
