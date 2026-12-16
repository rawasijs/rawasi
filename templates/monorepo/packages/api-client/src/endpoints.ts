import type { HttpClient } from '@rawasi/http';
import type {
  AcceptedInvitation,
  AcceptInvitation,
  CancelSubscription,
  ChangePassword,
  Checkout,
  CheckoutRequest,
  CreateInvitation,
  CreateRole,
  CreateUser,
  DeviceSession,
  ForgotPassword,
  Invitation,
  InvitationPreview,
  InvitationQuery,
  Login,
  LookupQuery,
  LookupRow,
  Me,
  MySubscription,
  Page,
  PageQuery,
  PermissionGroup,
  Plan,
  PlanChoice,
  RecoveryCodes,
  ResetPassword,
  Role,
  RoleOption,
  SearchQuery,
  Session,
  Subscription,
  SubscriptionInvoice,
  SubscriptionResult,
  TwoFactorSetup,
  UpdateRole,
  UpdateUser,
  User,
  UserOption,
  UserQuery,
  // rawasi:imports — `pnpm rawasi make:page` adds each page's types above this line
} from '@starter/api-types';

/**
 * Every route the apps call, typed by the API's own document (`@starter/api-types`). A new route
 * is added here once and both apps use it. Paths are relative to the client's base URL (`/api/v1`).
 */
export function createApi(http: HttpClient) {
  return {
    auth: {
      /** With two-step sign-in on, the first try answers MFA_REQUIRED: send it again with `code`. */
      login: (body: Login) => http.post<Session>('auth/login', body, { skipAuth: true }),
      logout: (refreshToken: string) =>
        http.post<void>('auth/logout', { refreshToken }, { skipAuth: true }),
      me: () => http.get<Me>('auth/me'),
      password: {
        forgot: (body: ForgotPassword) =>
          http.post<void>('auth/password/forgot', body, { skipAuth: true }),
        reset: (body: ResetPassword) =>
          http.post<void>('auth/password/reset', body, { skipAuth: true }),
        change: (body: ChangePassword) => http.post<void>('auth/password/change', body),
      },
      twoFactor: {
        setup: () => http.post<TwoFactorSetup>('auth/two-factor/setup'),
        enable: (code: string) => http.post<RecoveryCodes>('auth/two-factor/enable', { code }),
        disable: (code: string) => http.post<void>('auth/two-factor/disable', { code }),
      },
      sessions: {
        list: (query: PageQuery = {}) => http.get<Page<DeviceSession>>('auth/sessions', { query }),
        end: (id: string) => http.delete<void>(`auth/sessions/${id}`),
        endOthers: () => http.delete<void>('auth/sessions'),
      },
    },
    users: {
      list: (query: UserQuery = {}) => http.get<Page<User>>('users', { query }),
      lookup: (query: LookupQuery = {}) => http.get<Page<UserOption>>('users/lookup', { query }),
      get: (id: string) => http.get<User>(`users/${id}`),
      create: (body: CreateUser) => http.post<User>('users', body),
      update: (id: string, body: UpdateUser) => http.patch<User>(`users/${id}`, body),
      remove: (id: string) => http.delete<void>(`users/${id}`),
    },
    invitations: {
      list: (query: InvitationQuery = {}) => http.get<Page<Invitation>>('invitations', { query }),
      invite: (body: CreateInvitation) => http.post<Invitation>('invitations', body),
      resend: (id: string) => http.post<Invitation>(`invitations/${id}/resend`),
      cancel: (id: string) => http.delete<void>(`invitations/${id}`),
      /** The link's token (after `#` in `/invite#…`): whose invitation it is. */
      preview: (token: string) =>
        http.post<InvitationPreview>('invitations/preview', { token }, { skipAuth: true }),
      accept: (body: AcceptInvitation) =>
        http.post<AcceptedInvitation>('invitations/accept', body, { skipAuth: true }),
    },
    roles: {
      list: (query: SearchQuery = {}) => http.get<Page<Role>>('roles', { query }),
      lookup: (query: LookupQuery = {}) => http.get<Page<RoleOption>>('roles/lookup', { query }),
      permissions: () => http.get<PermissionGroup[]>('roles/permissions'),
      get: (id: string) => http.get<Role>(`roles/${id}`),
      create: (body: CreateRole) => http.post<Role>('roles', body),
      update: (id: string, body: UpdateRole) => http.patch<Role>(`roles/${id}`, body),
      remove: (id: string) => http.delete<void>(`roles/${id}`),
    },
    /** My subscription: the plans, subscribing and changing, its invoices and paying them. */
    subscriptions: {
      plans: () => http.get<Plan[]>('subscriptions/plans'),
      mine: () => http.get<MySubscription>('subscriptions/mine'),
      subscribe: (body: PlanChoice) => http.post<SubscriptionResult>('subscriptions/mine', body),
      change: (body: PlanChoice) =>
        http.post<SubscriptionResult>('subscriptions/mine/change', body),
      cancel: (body: CancelSubscription = {}) =>
        http.post<Subscription>('subscriptions/mine/cancel', body),
      resume: () => http.post<Subscription>('subscriptions/mine/resume'),
      forgetCard: () => http.delete<Subscription>('subscriptions/mine/card'),
      invoices: (query: PageQuery = {}) =>
        http.get<Page<SubscriptionInvoice>>('subscriptions/mine/invoices', { query }),
      /** The gateway's page for an open invoice: send the payer to `redirectUrl`. */
      checkout: (invoiceId: string, body: CheckoutRequest = {}) =>
        http.post<Checkout>(`subscriptions/mine/invoices/${invoiceId}/checkout`, body),
      /** Back from the gateway's page: the API asks it what became of the payment. */
      confirm: (invoiceId: string) =>
        http.post<SubscriptionInvoice>(`subscriptions/mine/invoices/${invoiceId}/confirm`),
    },
    // rawasi:endpoints — `pnpm rawasi make:page` adds each page's routes above this line
    /** Any module's picker (`GET /<resource>/lookup`): 15 a page, `search`, `includeIds`. */
    lookup: (resource: string, query: LookupQuery = {}) =>
      http.get<Page<LookupRow>>(`${resource}/lookup`, { query }),
  };
}

export type Api = ReturnType<typeof createApi>;
