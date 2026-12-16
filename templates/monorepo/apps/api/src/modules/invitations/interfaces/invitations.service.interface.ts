import type { Paginated } from '@rawasi/shared';
import type { ListQuery } from '@rawasi/nest-common';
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

export interface IInvitationsService {
  list(q: ListQuery<FilterInvitationDto>): Promise<Paginated<InvitationResponseDto>>;
  /** Emails a one-time link; `inviterId` is named in it. */
  invite(dto: CreateInvitationDto, inviterId: string): Promise<InvitationResponseDto>;
  /** A new link by email (the old one stops working), valid for the full time again. */
  resend(id: string, inviterId: string): Promise<InvitationResponseDto>;
  cancel(id: string): Promise<void>;
  /** Whose invitation a link is, while it works. */
  preview(token: string): Promise<InvitationPreviewDto>;
  /** Adds the person with their name and password; the link stops working. */
  accept(dto: AcceptInvitationDto): Promise<AcceptedInvitationDto>;
}
