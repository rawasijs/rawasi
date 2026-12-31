import type { HttpClient } from '@rawasi/http';
// rawasi:feature accounts
import type {
  ChangePassword,
  CreateStaffRole,
  CreateUser,
  DeviceSession,
  ForgotPassword,
  Login,
  LookupQuery,
  LookupRow,
  Me,
  Page,
  PageQuery,
  AddPasskey,
  Passkey,
  PasskeyAsked,
  PasskeySignIn,
  RecoveryCodes,
  ResetPassword,
  SearchQuery,
  Session,
  SignUp,
  SignUpStatus,
  StaffPermissionGroup,
  SaveIntegration,
  IntegrationService,
  IntegrationTest,
  TryIntegration,
  StaffRole,
  StaffRoleOption,
  TwoFactorSetup,
  UpdateStaffRole,
  Problem,
  ProblemDetail,
  ProblemsQuery,
  ReportPageError,
  ServerHealth,
  SetUserAccess,
  TrashItem,
  TrashQuery,
  TrashType,
  UpdateUser,
  User,
  UserAccess,
  UserOption,
  UserQuery,
  // rawasi:feature organizations
  AcceptedInvitation,
  AcceptInvitation,
  AddTeamMember,
  ChangeMemberRole,
  SetMemberAccess,
  CreateInvitation,
  CreateOrganization,
  CreatePlatformOrganization,
  CreateRole,
  CreateTeam,
  Invitation,
  InvitationPreview,
  InvitationQuery,
  Member,
  MemberAccess,
  MemberOption,
  MemberQuery,
  MyOrganization,
  Organization,
  PermissionGroup,
  PlatformOrganization,
  PlatformOrganizationQuery,
  Role,
  RoleOption,
  Team,
  TeamMember,
  TeamOption,
  UpdateOrganization,
  UpdatePlatformOrganization,
  UpdateRole,
  UpdateTeam,
  UpdateTeamMember,
  // rawasi:end organizations
  // rawasi:feature billing
  CancelSubscription,
  Checkout,
  CheckoutRequest,
  MySubscription,
  Plan,
  PlanChoice,
  Subscription,
  SubscriptionInvoice,
  SubscriptionResult,
  // rawasi:end billing
  // rawasi:feature cms
  BrokenLink,
  CmsCategory,
  CmsCalendarEntry,
  CmsChecklist,
  CmsForm,
  CmsFormLookupQuery,
  CmsFormOption,
  CmsFormQuery,
  CmsFormSummary,
  CmsLinkQuery,
  CmsLinkSourcesQuery,
  CmsOptions,
  LinkSource,
  LinkTarget,
  CmsCategoryLookupQuery,
  CmsCategoryOption,
  CmsCategoryQuery,
  CmsEntryLookupQuery,
  CmsEntryOption,
  CmsMedia,
  CmsMediaUse,
  CmsMediaQuery,
  CmsMenu,
  CmsMessage,
  CmsMessageQuery,
  CmsPage,
  CmsPageQuery,
  CmsPageSummary,
  CmsPost,
  CmsPostQuery,
  CmsPostSummary,
  CmsMissingPath,
  CmsMissingPathQuery,
  CmsRedirect,
  CmsRedirectQuery,
  CmsSettings,
  CmsSharedSection,
  CmsSharedSectionLookupQuery,
  CmsSharedSectionOption,
  CmsSharedSectionQuery,
  CmsSharedSectionSummary,
  CreateCmsCategory,
  CmsLook,
  CmsSeoHealth,
  CmsSeoHealthQuery,
  CmsSections,
  IndexNowKey,
  CmsSeoSettings,
  UpdateCmsLook,
  CmsTracking,
  CmsWord,
  ChangeCmsWord,
  CmsVisits,
  CmsVisitsQuery,
  CmsMessageReceived,
  CreateCmsForm,
  CreateCmsMessage,
  RecordMissingPath,
  RecordSiteVisit,
  CreateCmsPage,
  CreateCmsPost,
  CreateCmsRedirect,
  CreateCmsSharedSection,
  FeedItem,
  Home,
  MenuItem,
  PostCard,
  Preview,
  PreviewLink,
  PublicCategory,
  PublicForm,
  PublicPage,
  PublicPost,
  Publish,
  Revision,
  SearchHit,
  SendCmsForm,
  Site,
  PageCard,
  SitemapEntry,
  SiteLocaleQuery,
  SitePostsQuery,
  SiteSearchQuery,
  UpdateCmsCategory,
  UpdateCmsForm,
  UpdateCmsMedia,
  UpdateCmsMessage,
  UpdateCmsPage,
  UpdateCmsPost,
  UpdateCmsRedirect,
  UpdateCmsSettings,
  UpdateCmsSharedSection,
  UpdateCmsTracking,
  // rawasi:end cms
  // rawasi:feature marketing
  CampaignLookupQuery,
  CampaignOption,
  CampaignReportQuery,
  CampaignResults,
  CreateMarketingPage,
  CreateMarketingSpend,
  MarketingConnection,
  MarketingConnectionTest,
  MarketingDelivery,
  MarketingDeliveryQuery,
  MarketingPage,
  MarketingPageQuery,
  MarketingPageReport,
  MarketingPageReportQuery,
  MarketingPageRow,
  MarketingProvider,
  MarketingReport,
  MarketingReportQuery,
  MarketingSpend,
  MarketingSpendQuery,
  MarketingTemplate,
  MarketingTemplatesQuery,
  RecordMarketingContact,
  RecordMarketingVisit,
  UpdateMarketingConnection,
  UpdateMarketingPage,
  UpdateMarketingSpend,
  // rawasi:end marketing
  // rawasi:feature places
  CityLookupQuery,
  CityOption,
  CountryOption,
  GovernorateLookupQuery,
  GovernorateOption,
  RegionLookupQuery,
  RegionOption,
  // rawasi:end places
  // rawasi:feature audit
  AuditEntry,
  AuditQuery,
  AuditTypeOption,
  // rawasi:end audit
  // rawasi:feature attachments
  Attachment,
  AttachmentTarget,
  // rawasi:end attachments
  // rawasi:feature spreadsheets
  SheetColumnMatch,
  SheetImport,
  SheetImportDetail,
  SheetImportsQuery,
  // rawasi:end spreadsheets
  // rawasi:feature invoicing
  ConfigureZatca,
  ExemptionReason,
  ExemptionReasonQuery,
  TaxCreditNote,
  TaxInvoice,
  TaxInvoicesQuery,
  TaxInvoiceSummary,
  SaveTaxInvoice,
  InvoicingSeller,
  UpdateInvoicingSeller,
  ZatcaState,
  // rawasi:end invoicing
  // rawasi:feature payment-links
  AskForRecord,
  CreatePaymentLink,
  PayCheckout,
  PaymentGatewaySettings,
  PaymentGatewayTest,
  PaymentLink,
  PaymentLinkDetail,
  PaymentLinksQuery,
  PaymentLinksSummary,
  PayPage,
  RefundPaymentLink,
  SavePaymentGateway,
  StartCheckout,
  SendPaymentLink,
  // rawasi:end payment-links
  // rawasi:feature webhooks
  CreateWebhook,
  UpdateWebhook,
  Webhook,
  WebhookDelivery,
  WebhookKind,
  WebhookTest,
  WebhookWithSecret,
  // rawasi:end webhooks
  // rawasi:feature approvals
  ApprovalCounts,
  ApprovalKind,
  ApprovalRequest,
  ApprovalRequestDetail,
  ApprovalRequestsQuery,
  ApprovalType,
  ApprovalTypesQuery,
  ApproverOption,
  CreateApprovalRequest,
  CreateApprovalType,
  DecideApproval,
  MyApprovalDelegation,
  SetApprovalDelegation,
  UpdateApprovalType,
  // rawasi:end approvals
  // rawasi:feature notifications
  InAppNotification,
  NotificationDeliveriesQuery,
  NotificationDelivery,
  NotificationPreference,
  NotificationsQuery,
  SetNotificationPreference,
  // rawasi:end notifications
  // rawasi:feature assistant|visitor-chat|articles
  AiModels,
  AiSettings,
  AiUsage,
  ListAiModels,
  UpdateAiLimits,
  UpdateAiSettings,
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature visitor-chat
  AskChat,
  ChatAnswer,
  ChatRequested,
  ChatSettings,
  ChatStatus,
  SendChatRequest,
  UpdateChatSettings,
  VisitorChat,
  VisitorChatsQuery,
  VisitorChatSummary,
  // rawasi:end visitor-chat
  // rawasi:feature articles
  Article,
  ArticleDetail,
  ArticlePlan,
  ArticlesQuery,
  ArticleSource,
  CreateArticleSource,
  RewriteArticle,
  SaveArticlePlan,
  UpdateArticleSource,
  WriteArticle,
  // rawasi:end articles
  // rawasi:feature assistant
  AssistantConversation,
  AssistantConversationSummary,
  AssistantProposalResult,
  AssistantReply,
  AssistantStatus,
  // rawasi:end assistant
  // rawasi:feature connections
  ApiReference,
  ConnectInfo,
  Connection,
  ConnectionCall,
  ConnectionCallsQuery,
  ConnectionMade,
  ConnectionOption,
  CreateConnection,
  CreateOauthClient,
  OauthAllow,
  OauthAllowed,
  OauthClientMade,
  OauthRequest,
  OauthRequestInfo,
  UpdateConnection,
  // rawasi:end connections
  // rawasi:feature whatsapp
  ConnectWhatsAppNumber,
  SendWhatsAppMessage,
  SentWhatsAppMessage,
  WhatsAppConversation,
  WhatsAppMessage,
  WhatsAppNumber,
  // rawasi:end whatsapp
  // rawasi:feature follow-ups
  FollowedRecord,
  FollowUp,
  FollowUpAssigneeOption,
  FollowUpAssigneeQuery,
  FollowUpCounts,
  FollowUpCountsQuery,
  FollowUpEntry,
  FollowUpQuery,
  UpdateFollowUp,
  // rawasi:end follow-ups
  // rawasi:imports — `pnpm rawasi make:page` adds each page's types above this line
} from '@starter/api-types';
// rawasi:end accounts

// rawasi:feature accounts
/** A mail server may take its time to answer. */
const SENDING_TIMEOUT_MS = 45_000;
// rawasi:end accounts

/**
 * Every route the apps call, typed by the API's own document (`@starter/api-types`). A new route
 * is added here once and both apps use it. Paths are relative to the client's base URL (`/api/v1`).
 */
// rawasi:feature spreadsheets|cms
/** A whole list as a file, one to import, a film: they take their time. */
const FILE_TIMEOUT_MS = 15 * 60_000;

// rawasi:end spreadsheets|cms
// rawasi:feature accounts
/** What was deleted, for 30 days: brought back, or gone for good. */
export function createTrashApi(http: HttpClient, at: 'trash' | 'platform/trash') {
  return {
    list: (query: TrashQuery = {}) => http.get<Page<TrashItem>>(at, { query }),
    types: () => http.get<TrashType[]>(`${at}/types`),
    restore: (id: string) => http.post<void>(`${at}/${id}/restore`),
    purge: (id: string) => http.delete<void>(`${at}/${id}`),
  };
}
export type TrashApi = ReturnType<typeof createTrashApi>;

// rawasi:end accounts
export function createApi(http: HttpClient) {
  return {
    /** Whether the API answers (`ready`: and its database). */
    health: {
      live: () => http.get<void>('health', { skipAuth: true }),
      ready: () => http.get<void>('health/ready', { skipAuth: true }),
    },
    // rawasi:feature accounts
    auth: {
      /** With two-step sign-in on, the first try answers MFA_REQUIRED: send it again with `code`. */
      login: (body: Login) => http.post<Session>('auth/login', body, { skipAuth: true }),
      /** A new account (with organizations, its own one too), signed in (while sign-ups are open). */
      signUp: (body: SignUp) => http.post<Session>('auth/sign-up', body, { skipAuth: true }),
      /** Whether the app takes sign-ups: the apps show the way to it. */
      signUpStatus: () => http.get<SignUpStatus>('auth/sign-up', { skipAuth: true }),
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
      /** Signing in with a fingerprint, a face or the device's lock (WebAuthn). */
      passkeys: {
        /** What the device signs, then the session its answer opens. */
        ask: () =>
          http.post<PasskeyAsked>('auth/passkeys/sign-in/options', undefined, { skipAuth: true }),
        signIn: (body: PasskeySignIn) =>
          http.post<Session>('auth/passkeys/sign-in', body, { skipAuth: true }),
        list: () => http.get<Passkey[]>('auth/passkeys'),
        start: (password: string) => http.post<PasskeyAsked>('auth/passkeys/options', { password }),
        add: (body: AddPasskey) => http.post<Passkey>('auth/passkeys', body),
        remove: (id: string) => http.delete<void>(`auth/passkeys/${id}`),
      },
      sessions: {
        list: (query: PageQuery = {}) => http.get<Page<DeviceSession>>('auth/sessions', { query }),
        end: (id: string) => http.delete<void>(`auth/sessions/${id}`),
        endOthers: () => http.delete<void>('auth/sessions'),
      },
    },
    // rawasi:end accounts
    // rawasi:feature organizations
    /** The organization the session acts in (`x-organization-id`), and a person's own. */
    organization: {
      get: () => http.get<Organization>('organization'),
      update: (body: UpdateOrganization) => http.patch<Organization>('organization', body),
      /** Make an organization of my own (only while the app takes sign-ups). */
      create: (body: CreateOrganization) => http.post<MyOrganization>('organizations', body),
      /** Leave one of my organizations. */
      leave: (organizationId: string) =>
        http.delete<void>(`organizations/${organizationId}/membership`),
    },
    members: {
      list: (query: MemberQuery = {}) => http.get<Page<Member>>('members', { query }),
      /** By the person's id: what fields pointing at people hold. */
      lookup: (query: LookupQuery = {}) =>
        http.get<Page<MemberOption>>('members/lookup', { query }),
      get: (id: string) => http.get<Member>(`members/${id}`),
      changeRole: (id: string, body: ChangeMemberRole) => http.patch<Member>(`members/${id}`, body),
      /** What a member may do, and why: their role, what was given to them and taken from them. */
      access: (id: string) => http.get<MemberAccess>(`members/${id}/access`),
      setAccess: (id: string, body: SetMemberAccess) =>
        http.put<MemberAccess>(`members/${id}/access`, body),
      remove: (id: string) => http.delete<void>(`members/${id}`),
    },
    /** What was deleted in the organization. */
    trash: createTrashApi(http, 'trash'),
    teams: {
      list: (query: SearchQuery = {}) => http.get<Page<Team>>('teams', { query }),
      lookup: (query: LookupQuery = {}) => http.get<Page<TeamOption>>('teams/lookup', { query }),
      get: (id: string) => http.get<Team>(`teams/${id}`),
      create: (body: CreateTeam) => http.post<Team>('teams', body),
      update: (id: string, body: UpdateTeam) => http.patch<Team>(`teams/${id}`, body),
      remove: (id: string) => http.delete<void>(`teams/${id}`),
      members: (id: string, query: SearchQuery = {}) =>
        http.get<Page<TeamMember>>(`teams/${id}/members`, { query }),
      addMember: (id: string, body: AddTeamMember) =>
        http.post<TeamMember>(`teams/${id}/members`, body),
      updateMember: (id: string, membershipId: string, body: UpdateTeamMember) =>
        http.patch<TeamMember>(`teams/${id}/members/${membershipId}`, body),
      removeMember: (id: string, membershipId: string) =>
        http.delete<void>(`teams/${id}/members/${membershipId}`),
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
    /** The organization's own roles. */
    roles: {
      list: (query: SearchQuery = {}) => http.get<Page<Role>>('roles', { query }),
      lookup: (query: LookupQuery = {}) => http.get<Page<RoleOption>>('roles/lookup', { query }),
      permissions: () => http.get<PermissionGroup[]>('roles/permissions'),
      get: (id: string) => http.get<Role>(`roles/${id}`),
      create: (body: CreateRole) => http.post<Role>('roles', body),
      update: (id: string, body: UpdateRole) => http.patch<Role>(`roles/${id}`, body),
      remove: (id: string) => http.delete<void>(`roles/${id}`),
    },
    // rawasi:end organizations
    // rawasi:feature accounts
    /** For the people who run the app: every account, their staff roles (every organization). */
    integrations: {
      list: () => http.get<IntegrationService[]>('integrations'),
      /** A real message to whoever asks: through what is in use, or what is typed (`{}` for the first). */
      test: (service: IntegrationService['service'], body: TryIntegration) =>
        http.post<IntegrationTest>(`integrations/${service}/test`, body, {
          timeoutMs: SENDING_TIMEOUT_MS,
        }),
      save: (service: IntegrationService['service'], body: SaveIntegration) =>
        http.put<IntegrationService>(`integrations/${service}`, body),
      release: (service: IntegrationService['service']) =>
        http.delete<IntegrationService>(`integrations/${service}`),
    },
    platform: {
      // rawasi:feature organizations
      organizations: {
        list: (query: PlatformOrganizationQuery = {}) =>
          http.get<Page<PlatformOrganization>>('platform/organizations', { query }),
        get: (id: string) => http.get<PlatformOrganization>(`platform/organizations/${id}`),
        create: (body: CreatePlatformOrganization) =>
          http.post<PlatformOrganization>('platform/organizations', body),
        update: (id: string, body: UpdatePlatformOrganization) =>
          http.patch<PlatformOrganization>(`platform/organizations/${id}`, body),
      },
      // rawasi:end organizations
      users: {
        list: (query: UserQuery = {}) => http.get<Page<User>>('platform/users', { query }),
        lookup: (query: LookupQuery = {}) =>
          http.get<Page<UserOption>>('platform/users/lookup', { query }),
        get: (id: string) => http.get<User>(`platform/users/${id}`),
        create: (body: CreateUser) => http.post<User>('platform/users', body),
        update: (id: string, body: UpdateUser) => http.patch<User>(`platform/users/${id}`, body),
        /** What a person may do, and why: their role, what was given to them and taken from them. */
        access: (id: string) => http.get<UserAccess>(`platform/users/${id}/access`),
        setAccess: (id: string, body: SetUserAccess) =>
          http.put<UserAccess>(`platform/users/${id}/access`, body),
        remove: (id: string) => http.delete<void>(`platform/users/${id}`),
      },
      roles: {
        list: (query: SearchQuery = {}) => http.get<Page<StaffRole>>('platform/roles', { query }),
        lookup: (query: LookupQuery = {}) =>
          http.get<Page<StaffRoleOption>>('platform/roles/lookup', { query }),
        permissions: () => http.get<StaffPermissionGroup[]>('platform/roles/permissions'),
        get: (id: string) => http.get<StaffRole>(`platform/roles/${id}`),
        create: (body: CreateStaffRole) => http.post<StaffRole>('platform/roles', body),
        update: (id: string, body: UpdateStaffRole) =>
          http.patch<StaffRole>(`platform/roles/${id}`, body),
        remove: (id: string) => http.delete<void>(`platform/roles/${id}`),
      },
      /** What was deleted of the app's own. */
      trash: createTrashApi(http, 'platform/trash'),
      /** What broke, the server's backups and disk; a page of the web app tells of its own error. */
      problems: {
        list: (query: ProblemsQuery = {}) =>
          http.get<Page<Problem>>('platform/problems', { query }),
        get: (id: string) => http.get<ProblemDetail>(`platform/problems/${id}`),
        resolve: (id: string) => http.post<ProblemDetail>(`platform/problems/${id}/resolve`),
        server: () => http.get<ServerHealth>('platform/problems/server'),
        reportPage: (body: ReportPageError) => http.post<void>('platform/problems/pages', body),
      },
    },
    // rawasi:end accounts
    // rawasi:feature billing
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
    // rawasi:end billing
    // rawasi:feature cms
    cms: createCmsApi(http),
    site: createSiteApi(http),
    // rawasi:end cms
    // rawasi:feature marketing
    marketing: createMarketingApi(http),
    // rawasi:end marketing
    // rawasi:feature payment-links
    paymentLinks: createPaymentLinksApi(http),
    // rawasi:end payment-links
    // rawasi:feature webhooks
    webhooks: createWebhooksApi(http),
    // rawasi:end webhooks
    // rawasi:feature approvals
    approvals: createApprovalsApi(http),
    // rawasi:end approvals
    // rawasi:feature follow-ups
    followUps: createFollowUpsApi(http),
    // rawasi:end follow-ups
    // rawasi:feature places
    /** Pickers of what an address is made of: each takes its parent's id to show only its own. */
    places: {
      countries: (query: LookupQuery = {}) =>
        http.get<Page<CountryOption>>('countries/lookup', { query }),
      regions: (query: RegionLookupQuery = {}) =>
        http.get<Page<RegionOption>>('regions/lookup', { query }),
      governorates: (query: GovernorateLookupQuery = {}) =>
        http.get<Page<GovernorateOption>>('governorates/lookup', { query }),
      cities: (query: CityLookupQuery = {}) =>
        http.get<Page<CityOption>>('cities/lookup', { query }),
    },
    // rawasi:end places
    // rawasi:feature audit
    /** The activity log: who changed what (read only). */
    audit: {
      list: (query: AuditQuery = {}) => http.get<Page<AuditEntry>>('audit', { query }),
      entityTypes: (query: LookupQuery = {}) =>
        http.get<Page<AuditTypeOption>>('audit/entity-types', { query }),
    },
    // rawasi:end audit
    // rawasi:feature attachments
    /** Files attached to a record: PDFs and images. */
    attachments: {
      list: (target: AttachmentTarget) => http.get<Attachment[]>('attachments', { query: target }),
      upload: (target: AttachmentTarget, file: Blob, fileName: string) => {
        const body = new FormData();
        body.append('entityType', target.entityType);
        body.append('entityId', target.entityId);
        body.append('file', file, fileName);
        return http.post<Attachment>('attachments', body);
      },
      /** The file's bytes (downloaded with the session, never a public link). */
      file: (id: string) => http.get<Blob>(`attachments/${id}/file`, { responseType: 'blob' }),
      remove: (id: string) => http.delete<void>(`attachments/${id}`),
    },
    // rawasi:end attachments
    // rawasi:feature spreadsheets
    /** CSV and Excel files into a module (`resource`), step by step; each answers with the import. */
    spreadsheets: {
      template: (resource: string) =>
        http.get<Blob>('spreadsheets/template', { query: { resource }, responseType: 'blob' }),
      imports: (query: SheetImportsQuery = {}) =>
        http.get<Page<SheetImport>>('spreadsheets/imports', { query }),
      upload: (resource: string, file: Blob, fileName: string) => {
        const body = new FormData();
        body.append('resource', resource);
        body.append('file', file, fileName);
        return http.post<SheetImportDetail>('spreadsheets/imports', body, {
          timeoutMs: FILE_TIMEOUT_MS,
        });
      },
      get: (id: string) => http.get<SheetImportDetail>(`spreadsheets/imports/${id}`),
      check: (id: string, columns: SheetColumnMatch[]) =>
        http.put<SheetImportDetail>(`spreadsheets/imports/${id}/columns`, { columns }),
      confirm: (id: string) => http.post<SheetImportDetail>(`spreadsheets/imports/${id}/confirm`),
      /** The refused rows, each with what is wrong: to fix and upload again. */
      problems: (id: string) =>
        http.get<Blob>(`spreadsheets/imports/${id}/problems`, {
          responseType: 'blob',
          timeoutMs: FILE_TIMEOUT_MS,
        }),
      discard: (id: string) => http.delete<void>(`spreadsheets/imports/${id}`),
    },
    // rawasi:end spreadsheets
    // rawasi:feature invoicing
    /** Tax invoices and credit notes; the seller's details and its unit with ZATCA. */
    invoicing: {
      list: (query: TaxInvoicesQuery = {}) =>
        http.get<Page<TaxInvoiceSummary>>('invoicing/invoices', { query }),
      exemptionReasons: (query: ExemptionReasonQuery) =>
        http.get<Page<ExemptionReason>>('invoicing/invoices/exemption-reasons', { query }),
      get: (id: string) => http.get<TaxInvoice>(`invoicing/invoices/${id}`),
      create: (body: SaveTaxInvoice) => http.post<TaxInvoice>('invoicing/invoices', body),
      update: (id: string, body: SaveTaxInvoice) =>
        http.patch<TaxInvoice>(`invoicing/invoices/${id}`, body),
      remove: (id: string) => http.delete<void>(`invoicing/invoices/${id}`),
      issue: (id: string) => http.post<TaxInvoice>(`invoicing/invoices/${id}/issue`),
      creditNote: (id: string, body: TaxCreditNote) =>
        http.post<TaxInvoice>(`invoicing/invoices/${id}/credit-notes`, body),
      resend: (id: string) => http.post<TaxInvoice>(`invoicing/invoices/${id}/zatca`),
      /** An issued document's PDF, with the session. */
      pdf: (id: string) => http.get<Blob>(`invoicing/invoices/${id}/pdf`, { responseType: 'blob' }),
      /** Emails an issued document (the buyer's address when `email` is left out). */
      send: (id: string, email?: string) =>
        http.post<{ email: string }>(`invoicing/invoices/${id}/send`, email ? { email } : {}),
      /** The signed XML, with the session. */
      xml: (id: string) => http.get<Blob>(`invoicing/invoices/${id}/xml`, { responseType: 'blob' }),
      seller: () => http.get<InvoicingSeller>('invoicing/seller'),
      updateSeller: (body: UpdateInvoicingSeller) =>
        http.put<InvoicingSeller>('invoicing/seller', body),
      zatca: () => http.get<ZatcaState>('invoicing/zatca'),
      configureZatca: (body: ConfigureZatca) => http.put<ZatcaState>('invoicing/zatca', body),
      connectZatca: (otp: string) => http.post<ZatcaState>('invoicing/zatca/connect', { otp }),
      renewZatca: (otp: string) => http.post<ZatcaState>('invoicing/zatca/renew', { otp }),
      testZatca: () => http.post<ZatcaState>('invoicing/zatca/test'),
    },
    // rawasi:end invoicing
    // rawasi:feature notifications
    /** My bell, the notifications I choose; the log of what was sent (staff). */
    notifications: {
      list: (query: NotificationsQuery = {}) =>
        http.get<Page<InAppNotification>>('notifications', { query }),
      unread: () => http.get<{ count: number }>('notifications/unread'),
      /** These, or every unread one. */
      read: (ids?: string[]) =>
        http.post<{ count: number }>('notifications/read', ids ? { ids } : {}),
      preferences: () => http.get<NotificationPreference[]>('notifications/preferences'),
      setPreference: (body: SetNotificationPreference) =>
        http.put<NotificationPreference[]>('notifications/preferences', body),
      /** This phone gets my notifications as pushes; and no longer (signing out). */
      addDevice: (token: string, platform?: 'ios' | 'android') =>
        http.post<void>('notifications/devices', { token, ...(platform ? { platform } : {}) }),
      removeDevice: (token: string) => http.post<void>('notifications/devices/forget', { token }),
      deliveries: (query: NotificationDeliveriesQuery = {}) =>
        http.get<Page<NotificationDelivery>>('notifications/deliveries', { query }),
    },
    // rawasi:end notifications
    // rawasi:feature assistant|visitor-chat|articles
    /** The app's AI model, tried and priced; what it cost this month, and its limits. */
    ai: {
      settings: () => http.get<AiSettings>('ai/settings'),
      saveSettings: (body: UpdateAiSettings) => http.put<AiSettings>('ai/settings', body),
      models: (body: ListAiModels) => http.post<AiModels>('ai/settings/models', body),
      test: () => http.post<void>('ai/settings/test'),
      usage: () => http.get<AiUsage>('ai/usage'),
      saveLimits: (body: UpdateAiLimits) => http.put<AiUsage>('ai/usage/limits', body),
    },
    // rawasi:end assistant|visitor-chat|articles
    // rawasi:feature visitor-chat
    /** What visitors asked the site's chat, and how it is set. */
    visitorChat: {
      list: (query: VisitorChatsQuery) =>
        http.get<Page<VisitorChatSummary>>('visitor-chat/chats', { query }),
      get: (id: string) => http.get<VisitorChat>(`visitor-chat/chats/${id}`),
      remove: (id: string) => http.delete<void>(`visitor-chat/chats/${id}`),
      settings: () => http.get<ChatSettings>('visitor-chat/settings'),
      saveSettings: (body: UpdateChatSettings) =>
        http.put<ChatSettings>('visitor-chat/settings', body),
    },
    // rawasi:end visitor-chat
    // rawasi:feature articles
    /** The articles that write themselves: what was written, the plan and its sources. */
    articles: {
      list: (query: ArticlesQuery) => http.get<Page<Article>>('cms/articles', { query }),
      get: (id: string) => http.get<ArticleDetail>(`cms/articles/${id}`),
      write: (body: WriteArticle) => http.post<Article>('cms/articles/write', body),
      rewrite: (id: string, body: RewriteArticle) =>
        http.post<Article>(`cms/articles/${id}/rewrite`, body),
      publish: (id: string) => http.post<Article>(`cms/articles/${id}/publish`),
      reject: (id: string) => http.post<Article>(`cms/articles/${id}/reject`),
      plan: () => http.get<ArticlePlan>('cms/articles/plan'),
      savePlan: (body: SaveArticlePlan) => http.put<ArticlePlan>('cms/articles/plan', body),
      sources: (query: { page?: number; limit?: number }) =>
        http.get<Page<ArticleSource>>('cms/articles/sources', { query }),
      addSource: (body: CreateArticleSource) =>
        http.post<ArticleSource>('cms/articles/sources', body),
      updateSource: (id: string, body: UpdateArticleSource) =>
        http.patch<ArticleSource>(`cms/articles/sources/${id}`, body),
      removeSource: (id: string) => http.delete<void>(`cms/articles/sources/${id}`),
      readSource: (id: string) => http.post<ArticleSource>(`cms/articles/sources/${id}/read`),
    },
    // rawasi:end articles
    // rawasi:feature assistant
    /** The assistant: ask, read the conversation, say Yes or No to a proposed change. */
    assistant: {
      status: () => http.get<AssistantStatus>('assistant'),
      conversations: (query: PageQuery = {}) =>
        http.get<Page<AssistantConversationSummary>>('assistant/conversations', { query }),
      conversation: (id: string) =>
        http.get<AssistantConversation>(`assistant/conversations/${id}`),
      /** In a new conversation, or `conversationId`'s. */
      ask: (text: string, conversationId?: string) =>
        conversationId
          ? http.post<AssistantReply>(`assistant/conversations/${conversationId}/messages`, {
              text,
            })
          : http.post<AssistantReply>('assistant/conversations', { text }),
      confirm: (conversationId: string, proposalId: string) =>
        http.post<AssistantProposalResult>(`assistant/conversations/${conversationId}/confirm`, {
          id: proposalId,
        }),
      dismiss: (conversationId: string) =>
        http.post<void>(`assistant/conversations/${conversationId}/dismiss`),
      remove: (id: string) => http.delete<void>(`assistant/conversations/${id}`),
    },
    // rawasi:end assistant
    // rawasi:feature connections
    /** The programs connected from outside: with organizations, those of the one I act in. */
    connections: createConnectionsApi(http, 'connections'),
    // rawasi:feature organizations
    /** The programs of the people who run the app. */
    platformConnections: createConnectionsApi(http, 'platform/connections'),
    // rawasi:end organizations
    // rawasi:end connections
    // rawasi:feature whatsapp
    /** The organization's WhatsApp: its number, the conversations with customers, replies. */
    whatsapp: {
      number: () => http.get<WhatsAppNumber>('whatsapp/number'),
      connect: (body: ConnectWhatsAppNumber) => http.put<WhatsAppNumber>('whatsapp/number', body),
      disconnect: () => http.delete<void>('whatsapp/number'),
      conversations: (query: PageQuery & { search?: string } = {}) =>
        http.get<Page<WhatsAppConversation>>('whatsapp/conversations', { query }),
      conversation: (contact: string) =>
        http.get<WhatsAppConversation>(`whatsapp/conversations/${encodeURIComponent(contact)}`),
      messages: (contact: string, query: PageQuery = {}) =>
        http.get<Page<WhatsAppMessage>>(
          `whatsapp/conversations/${encodeURIComponent(contact)}/messages`,
          { query },
        ),
      /** Free text (within the 24 hours) or an approved template. */
      send: (contact: string, body: SendWhatsAppMessage) =>
        http.post<SentWhatsAppMessage>(
          `whatsapp/conversations/${encodeURIComponent(contact)}/messages`,
          body,
        ),
    },
    // rawasi:end whatsapp
    // rawasi:endpoints — `pnpm rawasi make:page` adds each page's routes above this line
    // rawasi:feature accounts
    /** Any module's picker (`GET /<resource>/lookup`): 15 a page, `search`, `includeIds`. */
    lookup: (resource: string, query: LookupQuery = {}) =>
      http.get<Page<LookupRow>>(`${resource}/lookup`, { query }),
    // rawasi:end accounts
  };
}

export type Api = ReturnType<typeof createApi>;
// rawasi:feature cms

const id = (value: string) => encodeURIComponent(value);

/** A page's or a post's routes: the same for both, under `cms/pages` or `cms/posts`. */
function entryApi<Entry, Summary, Query, Create, Update>(http: HttpClient, base: string) {
  return {
    list: (query: Query = {} as Query) =>
      http.get<Page<Summary>>(base, { query: query as Record<string, string | number | boolean> }),
    lookup: (query: CmsEntryLookupQuery = {}) =>
      http.get<Page<CmsEntryOption>>(`${base}/lookup`, { query }),
    get: (entryId: string) => http.get<Entry>(`${base}/${id(entryId)}`),
    create: (body: Create) => http.post<Entry>(base, body),
    update: (entryId: string, body: Update) => http.patch<Entry>(`${base}/${id(entryId)}`, body),
    publish: (entryId: string, body: Publish = {}) =>
      http.post<Entry>(`${base}/${id(entryId)}/publish`, body),
    unpublish: (entryId: string) => http.post<Entry>(`${base}/${id(entryId)}/unpublish`),
    archive: (entryId: string) => http.post<Entry>(`${base}/${id(entryId)}/archive`),
    remove: (entryId: string) => http.delete<void>(`${base}/${id(entryId)}`),
    revisions: (entryId: string, query: PageQuery = {}) =>
      http.get<Page<Revision>>(`${base}/${id(entryId)}/revisions`, { query }),
    restore: (entryId: string, revisionId: string, version: number) =>
      http.post<Entry>(`${base}/${id(entryId)}/revisions/${id(revisionId)}/restore`, { version }),
    preview: (entryId: string) => http.post<PreviewLink>(`${base}/${id(entryId)}/preview`),
  };
}

/** What goes with a file: a film's `posterId` is its still, uploaded before it. */
export interface CmsUploadFields {
  alt?: string;
  name?: string;
  posterId?: string;
}

/** The admin's routes for the site's content. */
export function createCmsApi(http: HttpClient) {
  return {
    pages: {
      ...entryApi<CmsPage, CmsPageSummary, CmsPageQuery, CreateCmsPage, UpdateCmsPage>(
        http,
        'cms/pages',
      ),
      /** A copy of it, as a draft at an address of its own. */
      duplicate: (pageId: string) => http.post<CmsPage>(`cms/pages/${id(pageId)}/duplicate`),
      /** Makes it the page the site's home shows. */
      makeHome: (pageId: string) => http.post<CmsPage>(`cms/pages/${id(pageId)}/home`),
    },
    posts: entryApi<CmsPost, CmsPostSummary, CmsPostQuery, CreateCmsPost, UpdateCmsPost>(
      http,
      'cms/posts',
    ),
    categories: {
      list: (query: CmsCategoryQuery = {}) =>
        http.get<Page<CmsCategory>>('cms/categories', { query }),
      lookup: (query: CmsCategoryLookupQuery = {}) =>
        http.get<Page<CmsCategoryOption>>('cms/categories/lookup', { query }),
      get: (categoryId: string) => http.get<CmsCategory>(`cms/categories/${id(categoryId)}`),
      create: (body: CreateCmsCategory) => http.post<CmsCategory>('cms/categories', body),
      update: (categoryId: string, body: UpdateCmsCategory) =>
        http.patch<CmsCategory>(`cms/categories/${id(categoryId)}`, body),
      remove: (categoryId: string) => http.delete<void>(`cms/categories/${id(categoryId)}`),
    },
    media: {
      list: (query: CmsMediaQuery = {}) => http.get<Page<CmsMedia>>('cms/media', { query }),
      get: (mediaId: string) => http.get<CmsMedia>(`cms/media/${id(mediaId)}`),
      /** What shows a file: why it cannot be deleted, by name. */
      uses: (mediaId: string, query: PageQuery = {}) =>
        http.get<Page<CmsMediaUse>>(`cms/media/${id(mediaId)}/uses`, { query }),
      /** A file from a file input (or a drop), its alt text with it. */
      upload: (file: Blob, fields: CmsUploadFields = {}) => {
        const form = new FormData();
        form.append('file', file);
        if (fields.alt) form.append('alt', fields.alt);
        if (fields.name) form.append('name', fields.name);
        if (fields.posterId) form.append('posterId', fields.posterId);
        return http.post<CmsMedia>('cms/media', form, { timeoutMs: FILE_TIMEOUT_MS });
      },
      update: (mediaId: string, body: UpdateCmsMedia) =>
        http.patch<CmsMedia>(`cms/media/${id(mediaId)}`, body),
      remove: (mediaId: string) => http.delete<void>(`cms/media/${id(mediaId)}`),
    },
    /** How the site's parts are linked. */
    links: {
      /** What there is to link to: the site's own pages, the CMS's, posts, categories. */
      list: (query: CmsLinkQuery = {}) => http.get<Page<LinkTarget>>('cms/links', { query }),
      /** What is at an address of the site, and whether visitors find it. */
      target: (path: string) => http.get<LinkTarget>('cms/links/target', { query: { path } }),
      /** What leads to an address: before its page is taken down. */
      sources: (query: CmsLinkSourcesQuery) =>
        http.get<Page<LinkSource>>('cms/links/sources', { query }),
      broken: (query: PageQuery = {}) => http.get<Page<BrokenLink>>('cms/links/broken', { query }),
    },
    /** What the staff open and close of the site besides its content, and its words. */
    options: {
      get: () => http.get<CmsOptions>('cms/options'),
      save: (body: CmsOptions) => http.put<CmsOptions>('cms/options', body),
    },
    /** What went out and what will, by day (in Riyadh; both days with it). */
    calendar: (query: { from: string; to: string }) =>
      http.get<CmsCalendarEntry[]>('cms/calendar', { query }),
    checklist: () => http.get<CmsChecklist>('cms/checklist'),
    menus: {
      list: () => http.get<CmsMenu[]>('cms/menus'),
      save: (key: 'header' | 'footer', locale: 'ar' | 'en', items: MenuItem[]) =>
        http.put<CmsMenu>(`cms/menus/${key}/${locale}`, { items }),
    },
    settings: {
      get: () => http.get<CmsSettings>('cms/settings'),
      save: (body: UpdateCmsSettings) => http.put<CmsSettings>('cms/settings', body),
    },
    /** Addresses visitors asked for and did not find, the most asked for first. */
    missingPaths: {
      list: (query: CmsMissingPathQuery = {}) =>
        http.get<Page<CmsMissingPath>>('cms/missing-paths', { query }),
      remove: (pathId: string) => http.delete<void>(`cms/missing-paths/${id(pathId)}`),
    },
    redirects: {
      list: (query: CmsRedirectQuery = {}) =>
        http.get<Page<CmsRedirect>>('cms/redirects', { query }),
      get: (redirectId: string) => http.get<CmsRedirect>(`cms/redirects/${id(redirectId)}`),
      create: (body: CreateCmsRedirect) => http.post<CmsRedirect>('cms/redirects', body),
      update: (redirectId: string, body: UpdateCmsRedirect) =>
        http.patch<CmsRedirect>(`cms/redirects/${id(redirectId)}`, body),
      remove: (redirectId: string) => http.delete<void>(`cms/redirects/${id(redirectId)}`),
    },
    /** Sections kept once, shown on every page that names them. */
    sharedSections: {
      list: (query: CmsSharedSectionQuery = {}) =>
        http.get<Page<CmsSharedSectionSummary>>('cms/shared-sections', { query }),
      lookup: (query: CmsSharedSectionLookupQuery = {}) =>
        http.get<Page<CmsSharedSectionOption>>('cms/shared-sections/lookup', { query }),
      get: (sectionId: string) =>
        http.get<CmsSharedSection>(`cms/shared-sections/${id(sectionId)}`),
      create: (body: CreateCmsSharedSection) =>
        http.post<CmsSharedSection>('cms/shared-sections', body),
      update: (sectionId: string, body: UpdateCmsSharedSection) =>
        http.patch<CmsSharedSection>(`cms/shared-sections/${id(sectionId)}`, body),
      remove: (sectionId: string) => http.delete<void>(`cms/shared-sections/${id(sectionId)}`),
    },
    /** The forms the staff build, for a page or the contact page to show. */
    forms: {
      list: (query: CmsFormQuery = {}) => http.get<Page<CmsFormSummary>>('cms/forms', { query }),
      lookup: (query: CmsFormLookupQuery = {}) =>
        http.get<Page<CmsFormOption>>('cms/forms/lookup', { query }),
      get: (formId: string) => http.get<CmsForm>(`cms/forms/${id(formId)}`),
      create: (body: CreateCmsForm) => http.post<CmsForm>('cms/forms', body),
      update: (formId: string, body: UpdateCmsForm) =>
        http.patch<CmsForm>(`cms/forms/${id(formId)}`, body),
      duplicate: (formId: string) => http.post<CmsForm>(`cms/forms/${id(formId)}/duplicate`),
      remove: (formId: string) => http.delete<void>(`cms/forms/${id(formId)}`),
    },
    messages: {
      list: (query: CmsMessageQuery = {}) => http.get<Page<CmsMessage>>('cms/messages', { query }),
      get: (messageId: string) => http.get<CmsMessage>(`cms/messages/${id(messageId)}`),
      update: (messageId: string, body: UpdateCmsMessage) =>
        http.patch<CmsMessage>(`cms/messages/${id(messageId)}`, body),
      remove: (messageId: string) => http.delete<void>(`cms/messages/${id(messageId)}`),
    },
    look: {
      get: () => http.get<CmsLook>('cms/look'),
      save: (body: UpdateCmsLook) => http.put<CmsLook>('cms/look', body),
    },
    seo: {
      get: () => http.get<CmsSeoSettings>('cms/seo'),
      save: (body: CmsSeoSettings) => http.put<CmsSeoSettings>('cms/seo', body),
      health: (query: CmsSeoHealthQuery = {}) =>
        http.get<CmsSeoHealth>('cms/seo/health', { query }),
    },
    /** The platforms that measure the site's visitors, and how visitors are asked. */
    tracking: {
      get: () => http.get<CmsTracking>('cms/tracking'),
      save: (body: UpdateCmsTracking) => http.put<CmsTracking>('cms/tracking', body),
    },
    /** The words the site says by itself: those the staff changed, and changing some. */
    words: {
      list: () => http.get<CmsWord[]>('cms/words'),
      save: (words: ChangeCmsWord[]) => http.patch<CmsWord[]>('cms/words', { words }),
    },
    /** The section types a page is built from, each with its fields. */
    sections: () => http.get<CmsSections>('cms/sections'),
    visits: (query: CmsVisitsQuery = {}) => http.get<CmsVisits>('cms/visits', { query }),
  };
}

/**
 * The public site's routes: no sign-in, published content only. The site's server calls them;
 * `createSiteClient` makes a client with nothing else.
 */
export function createSiteApi(http: HttpClient) {
  const open = { skipAuth: true } as const;
  return {
    details: (query: SiteLocaleQuery = {}) => http.get<Site>('site', { ...open, query }),
    home: (query: SiteLocaleQuery = {}) => http.get<Home>('site/home', { ...open, query }),
    page: (slug: string, query: SiteLocaleQuery = {}) =>
      http.get<PublicPage>(`site/pages/${id(slug)}`, { ...open, query }),
    posts: (query: SitePostsQuery = {}) =>
      http.get<Page<PostCard>>('site/posts', { ...open, query }),
    post: (slug: string, query: SiteLocaleQuery = {}) =>
      http.get<PublicPost>(`site/posts/${id(slug)}`, { ...open, query }),
    categories: (query: SiteLocaleQuery = {}) =>
      http.get<PublicCategory[]>('site/categories', { ...open, query }),
    search: (query: SiteSearchQuery) =>
      http.get<Page<SearchHit>>('site/search', { ...open, query }),
    /** The published pages by name, but the home page and those out of search. */
    pages: (query: SiteLocaleQuery = {}) => http.get<PageCard[]>('site/pages', { ...open, query }),
    sitemap: () => http.get<SitemapEntry[]>('site/sitemap', open),
    // rawasi:feature visitor-chat
    /** The chat with visitors: as the team set it, a question, and a name and a mobile left in it. */
    chat: {
      status: (query: SiteLocaleQuery = {}) =>
        http.get<ChatStatus>('site/chat', { ...open, query }),
      ask: (body: AskChat) => http.post<ChatAnswer>('site/chat', body, open),
      request: (body: SendChatRequest) => http.post<ChatRequested>('site/chat/request', body, open),
    },
    // rawasi:end visitor-chat
    /** The key the site answers at `/indexnow.txt` (a 404 while IndexNow is off). */
    indexNow: () => http.get<IndexNowKey>('site/indexnow', open),
    feed: (query: SiteLocaleQuery = {}) => http.get<FeedItem[]>('site/feed', { ...open, query }),
    /** Where an old address leads (a 404 when nowhere). */
    redirect: (path: string) =>
      http.get<{ to: string }>('site/redirect', { ...open, query: { path } }),
    /** An address asked for that the site does not have: counted for the admin. */
    missing: (body: RecordMissingPath) => http.post<void>('site/missing', body, open),
    preview: (token: string) => http.get<Preview>('site/preview', { ...open, query: { token } }),
    visited: (body: RecordSiteVisit) => http.post<void>('site/visits', body, open),
    sendMessage: (body: CreateCmsMessage) =>
      http.post<CmsMessageReceived>('site/messages', body, open),
    /** A form the staff built, and its answers. */
    form: (formId: string, query: SiteLocaleQuery = {}) =>
      http.get<PublicForm>(`site/forms/${id(formId)}`, { ...open, query }),
    sendForm: (formId: string, body: SendCmsForm) =>
      http.post<CmsMessageReceived>(`site/forms/${id(formId)}`, body, open),
    // rawasi:feature marketing
    /** What brought a visit, and what it came to: counted, never who it was. */
    marketing: {
      visited: (body: RecordMarketingVisit) => http.post<void>('site/marketing/visits', body, open),
      contacted: (body: RecordMarketingContact) =>
        http.post<void>('site/marketing/contacts', body, open),
    },
    // rawasi:end marketing
  };
}

export type CmsApi = ReturnType<typeof createCmsApi>;
export type SiteApi = ReturnType<typeof createSiteApi>;
// rawasi:end cms
// rawasi:feature marketing

/** What the adverts bring: the campaigns' pages, the report, what was spent, the ad platforms. */
export function createMarketingApi(http: HttpClient) {
  return {
    report: (query: MarketingReportQuery) =>
      http.get<MarketingReport>('marketing/report', { query }),
    campaigns: {
      list: (query: CampaignReportQuery) =>
        http.get<Page<CampaignResults>>('marketing/campaigns', { query }),
      lookup: (query: CampaignLookupQuery = {}) =>
        http.get<Page<CampaignOption>>('marketing/campaigns/lookup', { query }),
    },
    /** The CMS's pages that belong to a campaign, each with what it brought. */
    pages: {
      list: (query: MarketingPageQuery = {}) =>
        http.get<Page<MarketingPageRow>>('marketing/pages', { query }),
      templates: (query: MarketingTemplatesQuery = {}) =>
        http.get<MarketingTemplate[]>('marketing/pages/templates', { query }),
      get: (pageId: string) => http.get<MarketingPage>(`marketing/pages/${id(pageId)}`),
      create: (body: CreateMarketingPage) => http.post<MarketingPage>('marketing/pages', body),
      /** Its campaign and whom it is for; a page of the site's own becomes a campaign's. */
      save: (pageId: string, body: UpdateMarketingPage) =>
        http.put<MarketingPage>(`marketing/pages/${id(pageId)}`, body),
      duplicate: (pageId: string) =>
        http.post<MarketingPage>(`marketing/pages/${id(pageId)}/duplicate`),
      /** Back among the site's own pages: nothing of it is deleted. */
      release: (pageId: string) => http.delete<void>(`marketing/pages/${id(pageId)}`),
      report: (pageId: string, query: MarketingPageReportQuery = {}) =>
        http.get<MarketingPageReport>(`marketing/pages/${id(pageId)}/report`, { query }),
    },
    spends: {
      list: (query: MarketingSpendQuery = {}) =>
        http.get<Page<MarketingSpend>>('marketing/spends', { query }),
      get: (spendId: string) => http.get<MarketingSpend>(`marketing/spends/${id(spendId)}`),
      create: (body: CreateMarketingSpend) => http.post<MarketingSpend>('marketing/spends', body),
      update: (spendId: string, body: UpdateMarketingSpend) =>
        http.patch<MarketingSpend>(`marketing/spends/${id(spendId)}`, body),
      remove: (spendId: string) => http.delete<void>(`marketing/spends/${id(spendId)}`),
    },
    /** The ad platforms told of each request from the API itself. */
    connections: {
      list: () => http.get<MarketingConnection[]>('marketing/connections'),
      save: (provider: MarketingProvider, body: UpdateMarketingConnection) =>
        http.put<MarketingConnection>(`marketing/connections/${provider}`, body),
      test: (provider: MarketingProvider) =>
        http.post<MarketingConnectionTest>(`marketing/connections/${provider}/test`),
      /** Tells again what was refused in the last week: how many it was. */
      retry: (provider: MarketingProvider) =>
        http.post<{ count: number }>(`marketing/connections/${provider}/retry`),
    },
    deliveries: (query: MarketingDeliveryQuery = {}) =>
      http.get<Page<MarketingDelivery>>('marketing/deliveries', { query }),
  };
}
// rawasi:end marketing
// rawasi:feature follow-ups

/** Who goes back to each record the team answers, on which day, and what was said of it. */
export function createFollowUpsApi(http: HttpClient) {
  const of = ({ entityType, entityId }: FollowedRecord) => `follow-ups/${entityType}/${entityId}`;
  return {
    list: (query: FollowUpQuery = {}) => http.get<Page<FollowUp>>('follow-ups', { query }),
    counts: (query: FollowUpCountsQuery = {}) =>
      http.get<FollowUpCounts>('follow-ups/counts', { query }),
    /** People on the staff who may follow a record up. */
    assignees: (query: FollowUpAssigneeQuery = {}) =>
      http.get<Page<FollowUpAssigneeOption>>('follow-ups/assignees', { query }),
    get: (record: FollowedRecord) => http.get<FollowUp>(of(record)),
    /** Only what changes: who goes back to it, the day, or that it is finished with. */
    update: (record: FollowedRecord, body: UpdateFollowUp) =>
      http.patch<FollowUp>(of(record), body),
    /** Its notes and what was decided, the newest first. */
    entries: (record: FollowedRecord, query: PageQuery = {}) =>
      http.get<Page<FollowUpEntry>>(`${of(record)}/entries`, { query }),
    addNote: (record: FollowedRecord, body: string) =>
      http.post<FollowUpEntry>(`${of(record)}/notes`, { body }),
    removeNote: (record: FollowedRecord, noteId: string) =>
      http.delete<void>(`${of(record)}/notes/${noteId}`),
  };
}
// rawasi:end follow-ups
// rawasi:feature connections

/** Claude, ChatGPT, Gemini and other systems: how to connect one, what each may do and what it did. */
export function createConnectionsApi(http: HttpClient, at: 'connections' | 'platform/connections') {
  return {
    info: () => http.get<ConnectInfo>(`${at}/info`),
    list: (query: SearchQuery = {}) => http.get<Page<Connection>>(at, { query }),
    lookup: (query: LookupQuery = {}) =>
      http.get<Page<ConnectionOption>>(`${at}/lookup`, { query }),
    get: (id: string) => http.get<Connection>(`${at}/${id}`),
    /** With a key of its own, shown this once. */
    create: (body: CreateConnection) => http.post<ConnectionMade>(at, body),
    update: (id: string, body: UpdateConnection) => http.patch<Connection>(`${at}/${id}`, body),
    end: (id: string) => http.delete<void>(`${at}/${id}`),
    /** What the programs asked for in the last 90 days. */
    calls: (query: ConnectionCallsQuery = {}) =>
      http.get<Page<ConnectionCall>>(`${at}/calls`, { query }),
    /** The API as documented for other systems; the same as an OpenAPI file. */
    reference: () => http.get<ApiReference>(`${at}/api`),
    openApi: () => http.get<Record<string, unknown>>(`${at}/openapi.json`),
    /** A client id and secret, for a service that asks for them (Gemini Enterprise). */
    createClient: (body: CreateOauthClient) => http.post<OauthClientMade>(`${at}/clients`, body),
    /** An app that signs in by itself: who asks, then the person's yes. */
    request: (query: OauthRequest) => http.get<OauthRequestInfo>('oauth/request', { query }),
    allow: (body: OauthAllow) => http.post<OauthAllowed>(`${at}/authorize`, body),
  };
}
// rawasi:end connections
// rawasi:feature payment-links

/** What the team asks its customers for, and the page they pay it on. */
export function createPaymentLinksApi(http: HttpClient) {
  const at = (id: string) => `payment-links/${id}`;
  return {
    list: (query: PaymentLinksQuery = {}) =>
      http.get<Page<PaymentLink>>('payment-links', { query }),
    summary: () => http.get<PaymentLinksSummary>('payment-links/summary'),
    get: (id: string) => http.get<PaymentLinkDetail>(at(id)),
    create: (body: CreatePaymentLink) => http.post<PaymentLinkDetail>('payment-links', body),
    /** A record's own link: the one that waits, or a new one. */
    forRecord: (body: AskForRecord) => http.post<PaymentLinkDetail>('payment-links/records', body),
    send: (id: string, body: SendPaymentLink) => http.post<void>(`${at(id)}/send`, body),
    /** Asks the gateway now whether it was paid. */
    check: (id: string) => http.post<PaymentLinkDetail>(`${at(id)}/check`),
    markPaid: (id: string, note: string) =>
      http.post<PaymentLinkDetail>(`${at(id)}/mark-paid`, { note }),
    cancel: (id: string) => http.post<PaymentLinkDetail>(`${at(id)}/cancel`),
    refund: (id: string, body: RefundPaymentLink) =>
      http.post<PaymentLinkDetail>(`${at(id)}/refunds`, body),
    sendRefund: (id: string, refundId: string) =>
      http.post<PaymentLinkDetail>(`${at(id)}/refunds/${refundId}/send`),
    settleRefund: (id: string, refundId: string, outcome: 'done' | 'failed') =>
      http.post<PaymentLinkDetail>(`${at(id)}/refunds/${refundId}/settle`, { outcome }),
    settings: () => http.get<PaymentGatewaySettings>('payment-links/settings'),
    saveSettings: (body: SavePaymentGateway) =>
      http.put<PaymentGatewaySettings>('payment-links/settings', body),
    testSettings: (body: SavePaymentGateway) =>
      http.post<PaymentGatewayTest>('payment-links/settings/test', body),
    /** One of them, by its name; all when none is named. */
    turnOff: (provider?: SavePaymentGateway['provider']) =>
      http.delete<PaymentGatewaySettings>(
        `payment-links/settings${provider ? `?provider=${provider}` : ''}`,
      ),
    /** For whoever has the link. */
    pay: {
      view: (token: string) => http.get<PayPage>(`payment-links/pay/${token}`),
      checkout: (token: string, body: StartCheckout = {}) =>
        http.post<PayCheckout>(`payment-links/pay/${token}/checkout`, body),
      confirm: (token: string) => http.post<PayPage>(`payment-links/pay/${token}/confirm`),
    },
  };
}
// rawasi:end payment-links
// rawasi:feature webhooks

/** Other systems told of what happens here. */
export function createWebhooksApi(http: HttpClient) {
  const at = (id: string) => `webhooks/${id}`;
  return {
    kinds: () => http.get<WebhookKind[]>('webhooks/events'),
    list: (query: SearchQuery = {}) => http.get<Page<Webhook>>('webhooks', { query }),
    get: (id: string) => http.get<Webhook>(at(id)),
    /** Its secret is in the answer, this once. */
    create: (body: CreateWebhook) => http.post<WebhookWithSecret>('webhooks', body),
    update: (id: string, body: UpdateWebhook) => http.patch<Webhook>(at(id), body),
    remove: (id: string) => http.delete<void>(at(id)),
    newSecret: (id: string) => http.post<WebhookWithSecret>(`${at(id)}/secret`),
    test: (id: string) => http.post<WebhookTest>(`${at(id)}/test`),
    deliveries: (id: string, query: SearchQuery & { status?: WebhookDelivery['status'] } = {}) =>
      http.get<Page<WebhookDelivery>>(`${at(id)}/deliveries`, { query }),
    again: (id: string, deliveryId: string) =>
      http.post<void>(`${at(id)}/deliveries/${deliveryId}/send`),
  };
}
// rawasi:end webhooks
// rawasi:feature approvals

/** What people ask for and others agree to, and the path of each kind of request. */
export function createApprovalsApi(http: HttpClient) {
  return {
    list: (query: ApprovalRequestsQuery = {}) =>
      http.get<Page<ApprovalRequest>>('approvals/requests', { query }),
    counts: () => http.get<ApprovalCounts>('approvals/counts'),
    get: (id: string) => http.get<ApprovalRequestDetail>(`approvals/requests/${id}`),
    create: (body: CreateApprovalRequest) =>
      http.post<ApprovalRequestDetail>('approvals/requests', body),
    decide: (id: string, body: DecideApproval) =>
      http.post<ApprovalRequestDetail>(`approvals/requests/${id}/decision`, body),
    cancel: (id: string) => http.post<ApprovalRequestDetail>(`approvals/requests/${id}/cancel`),
    /** Who decides in my place while I am away. */
    delegation: () => http.get<MyApprovalDelegation>('approvals/delegation'),
    setDelegation: (body: SetApprovalDelegation) =>
      http.put<MyApprovalDelegation>('approvals/delegation', body),
    endDelegation: () => http.delete<void>('approvals/delegation'),
    /** Roles and people a step may be given to. */
    approvers: (query: SearchQuery = {}) =>
      http.get<Page<ApproverOption>>('approvals/approvers', { query }),
    kinds: () => http.get<ApprovalKind[]>('approvals/kinds'),
    types: {
      list: (query: ApprovalTypesQuery = {}) =>
        http.get<Page<ApprovalType>>('approvals/types', { query }),
      get: (id: string) => http.get<ApprovalType>(`approvals/types/${id}`),
      create: (body: CreateApprovalType) => http.post<ApprovalType>('approvals/types', body),
      update: (id: string, body: UpdateApprovalType) =>
        http.patch<ApprovalType>(`approvals/types/${id}`, body),
      remove: (id: string) => http.delete<void>(`approvals/types/${id}`),
    },
  };
}
// rawasi:end approvals
