import type { components, paths } from './schema';

/** The API's shapes, generated from openapi.json (`pnpm api:types` at the root). Never hand-written. */
export type Schemas = components['schemas'];

export type Session = Schemas['SessionDto'];
export type Me = Schemas['MeDto'];
export type Login = Schemas['LoginDto'];
export type User = Schemas['UserResponseDto'];
export type UserOption = Schemas['UserLookupDto'];
export type CreateUser = Schemas['CreateUserDto'];
export type UpdateUser = Schemas['UpdateUserDto'];
export type Role = Schemas['RoleResponseDto'];
export type RoleOption = Schemas['RoleLookupDto'];
export type CreateRole = Schemas['CreateRoleDto'];
export type UpdateRole = Schemas['UpdateRoleDto'];
export type PermissionGroup = Schemas['PermissionResourceDto'];
export type ForgotPassword = Schemas['ForgotPasswordDto'];
export type ResetPassword = Schemas['ResetPasswordDto'];
export type ChangePassword = Schemas['ChangePasswordDto'];
export type TwoFactorSetup = Schemas['TwoFactorSetupDto'];
export type RecoveryCodes = Schemas['RecoveryCodesDto'];
export type DeviceSession = Schemas['DeviceSessionDto'];
export type Invitation = Schemas['InvitationResponseDto'];
export type CreateInvitation = Schemas['CreateInvitationDto'];
export type InvitationPreview = Schemas['InvitationPreviewDto'];
export type AcceptInvitation = Schemas['AcceptInvitationDto'];
export type AcceptedInvitation = Schemas['AcceptedInvitationDto'];
export type Plan = Schemas['SubscriptionPlanDto'];
export type MySubscription = Schemas['SubscriptionSummaryDto'];
export type Subscription = Schemas['SubscriptionDto'];
export type SubscriptionInvoice = Schemas['SubscriptionInvoiceDto'];
export type SubscriptionResult = Schemas['SubscriptionResultDto'];
export type PlanChoice = Schemas['SubscriptionPlanChoiceBody'];
export type CheckoutRequest = Schemas['SubscriptionCheckoutBody'];
export type Checkout = Schemas['SubscriptionCheckoutDto'];
export type CancelSubscription = Schemas['CancelSubscriptionBody'];

/** Every list: `{ data, meta }`. */
export interface Page<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/** A picker's row: its id, and what it is called (`label`, or `name` on the starter's own). */
export type LookupRow = { id: string } & Record<string, unknown>;

/** A route's query parameters, as the API documents them. */
export type QueryOf<P extends keyof paths> = paths[P] extends {
  get: { parameters: { query?: infer Q } };
}
  ? NonNullable<Q>
  : never;

/** The list routes' queries. */
export type UserQuery = QueryOf<'/api/v1/users'>;
export type SearchQuery = QueryOf<'/api/v1/roles'>;
export type LookupQuery = QueryOf<'/api/v1/roles/lookup'>;
export type PageQuery = QueryOf<'/api/v1/auth/sessions'>;
export type InvitationQuery = QueryOf<'/api/v1/invitations'>;

// rawasi:types — `pnpm rawasi make:page` adds each page's types above this line
