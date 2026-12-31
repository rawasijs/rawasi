import type { components, paths } from './schema';

/** The API's shapes, generated from openapi.json (`pnpm api:types` at the root). Never hand-written. */
export type Schemas = components['schemas'];
// rawasi:feature accounts

export type Session = Schemas['SessionDto'];
export type Me = Schemas['MeDto'];
// rawasi:feature organizations
export type MyOrganization = Schemas['MyOrganizationDto'];
// rawasi:end organizations
export type Login = Schemas['LoginDto'];
export type SignUp = Schemas['SignUpDto'];
export type SignUpStatus = Schemas['SignUpStatusDto'];
// rawasi:end accounts
// rawasi:feature organizations

// The organization a request acts in: its details, members, roles and teams.
export type Organization = Schemas['OrganizationResponseDto'];
export type CreateOrganization = Schemas['CreateOrganizationDto'];
export type UpdateOrganization = Schemas['UpdateOrganizationDto'];
export type Member = Schemas['MemberResponseDto'];
export type MemberOption = Schemas['MemberLookupDto'];
export type ChangeMemberRole = Schemas['ChangeMemberRoleDto'];
export type MemberAccess = Schemas['MemberAccessDto'];
export type SetMemberAccess = Schemas['SetMemberAccessDto'];
export type Role = Schemas['RoleResponseDto'];
export type RoleOption = Schemas['RoleLookupDto'];
export type CreateRole = Schemas['CreateRoleDto'];
export type UpdateRole = Schemas['UpdateRoleDto'];
export type Team = Schemas['TeamResponseDto'];
export type TeamOption = Schemas['TeamLookupDto'];
export type CreateTeam = Schemas['CreateTeamDto'];
export type UpdateTeam = Schemas['UpdateTeamDto'];
export type TeamMember = Schemas['TeamMemberDto'];
export type AddTeamMember = Schemas['AddTeamMemberDto'];
export type UpdateTeamMember = Schemas['UpdateTeamMemberDto'];
export type PlatformOrganization = Schemas['PlatformOrganizationDto'];
export type CreatePlatformOrganization = Schemas['CreatePlatformOrganizationDto'];
export type UpdatePlatformOrganization = Schemas['UpdatePlatformOrganizationDto'];
// rawasi:end organizations
// rawasi:feature accounts

// For the people who run the app: every account, their staff roles.
export type User = Schemas['UserResponseDto'];
export type UserOption = Schemas['UserLookupDto'];
export type CreateUser = Schemas['CreateUserDto'];
export type UpdateUser = Schemas['UpdateUserDto'];
export type UserAccess = Schemas['UserAccessDto'];
export type SetUserAccess = Schemas['SetUserAccessDto'];
export type StaffRole = Schemas['StaffRoleResponseDto'];
export type StaffRoleOption = Schemas['StaffRoleLookupDto'];
export type CreateStaffRole = Schemas['CreateStaffRoleDto'];
export type UpdateStaffRole = Schemas['UpdateStaffRoleDto'];
export type StaffPermissionGroup = Schemas['PermissionResourceDto'];
/** A resource of the permission catalog, as a role editor shows it (any kind of role). */
export type PermissionGroup = Pick<StaffPermissionGroup, 'resource' | 'label' | 'section' | 'keys'>;

// What was deleted: an organization's, or the app's own.
export type TrashItem = Schemas['TrashItemDto'];
export type TrashType = Schemas['TrashTypeDto'];
export type TrashQuery = QueryOf<'/api/v1/platform/trash'>;

// What broke, and how the server is doing.
export type Problem = Schemas['ProblemDto'];
export type ProblemDetail = Schemas['ProblemDetailDto'];
export type ProblemsQuery = QueryOf<'/api/v1/platform/problems'>;
export type ServerHealth = Schemas['ServerHealthDto'];
export type ReportPageError = Schemas['ReportPageErrorDto'];

// Who sends the emails and the text messages.
export type IntegrationService = Schemas['IntegrationServiceDto'];
export type IntegrationField = Schemas['IntegrationFieldDto'];
export type IntegrationTest = Schemas['IntegrationTestDto'];
export type SaveIntegration = Schemas['SaveIntegrationDto'];
export type TryIntegration = Schemas['TestIntegrationDto'];

export type ForgotPassword = Schemas['ForgotPasswordDto'];
export type ResetPassword = Schemas['ResetPasswordDto'];
export type ChangePassword = Schemas['ChangePasswordDto'];
export type TwoFactorSetup = Schemas['TwoFactorSetupDto'];
export type Passkey = Schemas['PasskeyDto'];
export type PasskeyAsked = Schemas['PasskeyAskedDto'];
export type AddPasskey = Schemas['AddPasskeyDto'];
export type PasskeySignIn = Schemas['PasskeySignInDto'];
export type RecoveryCodes = Schemas['RecoveryCodesDto'];
export type DeviceSession = Schemas['DeviceSessionDto'];
// rawasi:end accounts
// rawasi:feature organizations
export type Invitation = Schemas['InvitationResponseDto'];
export type CreateInvitation = Schemas['CreateInvitationDto'];
export type InvitationPreview = Schemas['InvitationPreviewDto'];
export type AcceptInvitation = Schemas['AcceptInvitationDto'];
export type AcceptedInvitation = Schemas['AcceptedInvitationDto'];
// rawasi:end organizations
// rawasi:feature billing
export type Plan = Schemas['SubscriptionPlanDto'];
export type MySubscription = Schemas['SubscriptionSummaryDto'];
export type Subscription = Schemas['SubscriptionDto'];
export type SubscriptionInvoice = Schemas['SubscriptionInvoiceDto'];
export type SubscriptionResult = Schemas['SubscriptionResultDto'];
export type PlanChoice = Schemas['SubscriptionPlanChoiceBody'];
export type CheckoutRequest = Schemas['SubscriptionCheckoutBody'];
export type Checkout = Schemas['SubscriptionCheckoutDto'];
export type CancelSubscription = Schemas['CancelSubscriptionBody'];
// rawasi:end billing
// rawasi:feature cms

// The site's content (the CMS): the admin's shapes, then the public site's.
export type Block = Schemas['CmsPageDto']['blocks'][number];
export type BlockType = Block['type'];
export type MediaRef = Schemas['MediaRefDto'];
export type PersonRef = Schemas['PersonRefDto'];
export type TranslationRef = Schemas['TranslationRefDto'];
export type Revision = Schemas['RevisionDto'];
export type PreviewLink = Schemas['PreviewLinkDto'];
export type Publish = Schemas['PublishDto'];
export type CmsPage = Schemas['CmsPageDto'];
export type CmsPageSummary = Schemas['CmsPageSummaryDto'];
export type CreateCmsPage = Schemas['CreateCmsPageDto'];
export type UpdateCmsPage = Schemas['UpdateCmsPageDto'];
export type CmsEntryOption = Schemas['CmsEntryLookupDto'];
export type CmsPost = Schemas['CmsPostDto'];
export type CmsPostSummary = Schemas['CmsPostSummaryDto'];
export type CreateCmsPost = Schemas['CreateCmsPostDto'];
export type UpdateCmsPost = Schemas['UpdateCmsPostDto'];
export type CategoryRef = Schemas['CategoryRefDto'];
export type CmsCategory = Schemas['CmsCategoryDto'];
export type CmsCategoryOption = Schemas['CmsCategoryLookupDto'];
export type CreateCmsCategory = Schemas['CreateCmsCategoryDto'];
export type UpdateCmsCategory = Schemas['UpdateCmsCategoryDto'];
export type CmsMedia = Schemas['CmsMediaDto'];
export type CmsMediaUse = Schemas['CmsMediaUseDto'];
export type UpdateCmsMedia = Schemas['UpdateCmsMediaDto'];
export type MenuItem = Schemas['MenuItemDto'];
export type CmsMenu = Schemas['CmsMenuDto'];
/** What a link of the site opens, by its title, and whether visitors find it. */
export type LinkTarget = Schemas['LinkTargetDto'];
export type LinkKind = LinkTarget['kind'];
export type LinkState = LinkTarget['state'];
export type LinkSource = Schemas['LinkSourceDto'];
export type BrokenLink = Schemas['BrokenLinkDto'];
export type CmsOptions = Schemas['CmsOptionsDto'];
export type SitePageOption = Schemas['SitePageOptionDto'];
export type CmsCalendarEntry = Schemas['CmsCalendarEntryDto'];
export type CmsChecklist = Schemas['CmsChecklistDto'];
export type ChecklistKey = CmsChecklist['items'][number]['key'];
export type CmsSettings = Schemas['CmsSettingsDto'];
export type UpdateCmsSettings = Schemas['UpdateCmsSettingsDto'];
export type LocalizedText = Schemas['LocalizedTextDto'];
export type SocialLinks = Schemas['SocialLinksDto'];
export type CmsMissingPath = Schemas['CmsMissingPathDto'];
export type RecordMissingPath = Schemas['RecordMissingPathDto'];
export type CmsRedirect = Schemas['CmsRedirectDto'];
export type CreateCmsRedirect = Schemas['CreateCmsRedirectDto'];
export type UpdateCmsRedirect = Schemas['UpdateCmsRedirectDto'];
export type CmsMessage = Schemas['CmsMessageDto'];
export type CreateCmsMessage = Schemas['CreateCmsMessageDto'];
export type CmsMessageReceived = Schemas['CmsMessageReceivedDto'];
export type UpdateCmsMessage = Schemas['UpdateCmsMessageDto'];
/** A form the staff build: its questions in both languages, and what shows it. */
export type CmsForm = Schemas['CmsFormDto'];
export type CmsFormSummary = Schemas['CmsFormSummaryDto'];
export type CmsFormOption = Schemas['CmsFormLookupDto'];
export type CreateCmsForm = Schemas['CreateCmsFormDto'];
export type UpdateCmsForm = Schemas['UpdateCmsFormDto'];
export type FormField = Schemas['FormFieldDto'];
/** A section kept once and shown on many pages. */
export type CmsSharedSection = Schemas['CmsSharedSectionDto'];
export type CmsSharedSectionSummary = Schemas['CmsSharedSectionSummaryDto'];
export type CmsSharedSectionOption = Schemas['CmsSharedSectionLookupDto'];
export type CreateCmsSharedSection = Schemas['CreateCmsSharedSectionDto'];
export type UpdateCmsSharedSection = Schemas['UpdateCmsSharedSectionDto'];
/** Something the site shows a record in: a page, a post, the contact page. */
export type CmsUse = Schemas['CmsUseDto'];
export type CmsVisits = Schemas['CmsVisitsDto'];
export type CmsLook = Schemas['CmsLookDto'];
export type UpdateCmsLook = Schemas['UpdateCmsLookDto'];
export type SiteLook = Schemas['SiteLookDto'];
export type CmsSeoSettings = Schemas['CmsSeoSettingsDto'];
export type CmsSeoHealth = Schemas['CmsSeoHealthDto'];
/** What measures the site's visitors, and how they are asked. */
export type CmsTracking = Schemas['CmsTrackingDto'];
export type UpdateCmsTracking = Schemas['UpdateCmsTrackingDto'];
/** A word the site says by itself, as the staff changed it. */
export type CmsWord = Schemas['CmsWordDto'];
export type ChangeCmsWord = Schemas['ChangeCmsWordDto'];
export type IndexNowKey = Schemas['IndexNowKeyDto'];
export type CmsSections = Schemas['CmsSectionsDto'];
export type SectionDefinition = Schemas['SectionDefinitionDto'];
export type SectionField = Schemas['SectionFieldDto'];
/** A full-width part of a page: its type, its fields as that type describes them, its style. */
export type SectionBlock = Schemas['SectionBlockDto'];
export type RecordSiteVisit = Schemas['RecordSiteVisitDto'];
export type Site = Schemas['SiteDto'];
export type Home = Schemas['HomeDto'];
export type PublicPage = Schemas['PublicPageDto'];
export type PublicPost = Schemas['PublicPostDto'];
export type PostCard = Schemas['PostCardDto'];
export type PublicCategory = Schemas['PublicCategoryDto'];
/** A form as visitors are asked it, in one language. */
export type PublicForm = Schemas['PublicFormDto'];
export type PublicFormField = Schemas['PublicFormFieldDto'];
export type SendCmsForm = Schemas['SendCmsFormDto'];
export type SearchHit = Schemas['SearchHitDto'];
export type PageCard = Schemas['PageCardDto'];
export type SitemapEntry = Schemas['SitemapEntryDto'];
export type FeedItem = Schemas['FeedItemDto'];
export type Preview = Schemas['PreviewDto'];
export type Alternate = Schemas['AlternateDto'];
// rawasi:end cms
// rawasi:feature marketing

// What the adverts bring: the campaigns' pages, the report, what was spent, the ad platforms.
/** Where a visit or a request came from; null when nobody said. */
export type MarketingSource = Schemas['SourceDto'];
export type MarketingChannel = Schemas['MarketingSpendDto']['channel'];
export type MarketingResults = Schemas['MarketingResultsDto'];
export type MarketingReport = Schemas['MarketingReportDto'];
export type MarketingDay = Schemas['MarketingDayDto'];
export type ChannelResults = Schemas['ChannelResultsDto'];
export type CampaignResults = Schemas['CampaignResultsDto'];
export type CampaignOption = Schemas['CampaignOptionDto'];
export type MarketingPage = Schemas['MarketingPageDto'];
export type MarketingPageRow = Schemas['MarketingPageRowDto'];
export type MarketingPageNumbers = Schemas['MarketingPageNumbersDto'];
export type MarketingPageReport = Schemas['MarketingPageReportDto'];
export type MarketingTemplate = Schemas['MarketingTemplateDto'];
export type CreateMarketingPage = Schemas['CreateMarketingPageDto'];
export type UpdateMarketingPage = Schemas['UpdateMarketingPageDto'];
export type MarketingSpend = Schemas['MarketingSpendDto'];
export type CreateMarketingSpend = Schemas['CreateMarketingSpendDto'];
export type UpdateMarketingSpend = Schemas['UpdateMarketingSpendDto'];
export type MarketingConnection = Schemas['MarketingConnectionDto'];
export type MarketingProvider = MarketingConnection['provider'];
export type UpdateMarketingConnection = Schemas['UpdateMarketingConnectionDto'];
export type MarketingConnectionTest = Schemas['MarketingConnectionTestDto'];
export type MarketingDelivery = Schemas['MarketingDeliveryDto'];
export type RecordMarketingVisit = Schemas['RecordMarketingVisitDto'];
export type RecordMarketingContact = Schemas['RecordMarketingContactDto'];
// rawasi:end marketing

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

// rawasi:feature accounts
/** The list routes' queries. */
export type UserQuery = QueryOf<'/api/v1/platform/users'>;
export type SearchQuery = QueryOf<'/api/v1/platform/roles'>;
export type LookupQuery = QueryOf<'/api/v1/platform/roles/lookup'>;
export type PageQuery = QueryOf<'/api/v1/auth/sessions'>;
// rawasi:end accounts
// rawasi:feature organizations
export type MemberQuery = QueryOf<'/api/v1/members'>;
export type PlatformOrganizationQuery = QueryOf<'/api/v1/platform/organizations'>;
export type InvitationQuery = QueryOf<'/api/v1/invitations'>;
// rawasi:end organizations
// rawasi:feature cms
export type CmsPageQuery = QueryOf<'/api/v1/cms/pages'>;
export type CmsPostQuery = QueryOf<'/api/v1/cms/posts'>;
export type CmsEntryLookupQuery = QueryOf<'/api/v1/cms/pages/lookup'>;
export type CmsCategoryQuery = QueryOf<'/api/v1/cms/categories'>;
export type CmsCategoryLookupQuery = QueryOf<'/api/v1/cms/categories/lookup'>;
export type CmsMediaQuery = QueryOf<'/api/v1/cms/media'>;
export type CmsLinkQuery = QueryOf<'/api/v1/cms/links'>;
export type CmsLinkSourcesQuery = QueryOf<'/api/v1/cms/links/sources'>;
export type CmsMessageQuery = QueryOf<'/api/v1/cms/messages'>;
export type CmsSharedSectionQuery = QueryOf<'/api/v1/cms/shared-sections'>;
export type CmsSharedSectionLookupQuery = QueryOf<'/api/v1/cms/shared-sections/lookup'>;
export type CmsFormQuery = QueryOf<'/api/v1/cms/forms'>;
export type CmsFormLookupQuery = QueryOf<'/api/v1/cms/forms/lookup'>;
export type CmsMissingPathQuery = QueryOf<'/api/v1/cms/missing-paths'>;
export type CmsRedirectQuery = QueryOf<'/api/v1/cms/redirects'>;
export type CmsVisitsQuery = QueryOf<'/api/v1/cms/visits'>;
export type CmsSeoHealthQuery = QueryOf<'/api/v1/cms/seo/health'>;
export type SiteLocaleQuery = QueryOf<'/api/v1/site'>;
export type SitePostsQuery = QueryOf<'/api/v1/site/posts'>;
export type SiteSearchQuery = QueryOf<'/api/v1/site/search'>;
// rawasi:end cms
// rawasi:feature marketing
export type MarketingReportQuery = QueryOf<'/api/v1/marketing/report'>;
export type CampaignReportQuery = QueryOf<'/api/v1/marketing/campaigns'>;
export type CampaignLookupQuery = QueryOf<'/api/v1/marketing/campaigns/lookup'>;
export type MarketingPageQuery = QueryOf<'/api/v1/marketing/pages'>;
export type MarketingPageReportQuery = QueryOf<'/api/v1/marketing/pages/{id}/report'>;
export type MarketingTemplatesQuery = QueryOf<'/api/v1/marketing/pages/templates'>;
export type MarketingSpendQuery = QueryOf<'/api/v1/marketing/spends'>;
export type MarketingDeliveryQuery = QueryOf<'/api/v1/marketing/deliveries'>;
// rawasi:end marketing
// rawasi:feature places
/** What an address is made of: countries, and the Kingdom's regions, governorates and cities. */
export type CountryOption = Schemas['CountryLookupDto'];
export type RegionOption = Schemas['RegionLookupDto'];
export type GovernorateOption = Schemas['GovernorateLookupDto'];
export type CityOption = Schemas['CityLookupDto'];
export type RegionLookupQuery = QueryOf<'/api/v1/regions/lookup'>;
export type GovernorateLookupQuery = QueryOf<'/api/v1/governorates/lookup'>;
export type CityLookupQuery = QueryOf<'/api/v1/cities/lookup'>;
// rawasi:end places
// rawasi:feature audit
/** The activity log: an entry, and the list's filters. */
export type AuditEntry = Schemas['AuditEntryDto'];
export type AuditQuery = QueryOf<'/api/v1/audit'>;
export type AuditTypeOption = Schemas['AuditTypeOptionDto'];
// rawasi:end audit
// rawasi:feature attachments
/** A file attached to a record, and the record it belongs to. */
export type Attachment = Schemas['AttachmentDto'];
export type AttachmentTarget = QueryOf<'/api/v1/attachments'>;
// rawasi:end attachments
// rawasi:feature spreadsheets
/** A CSV or Excel file being imported into a module: its columns, its preview, its problems. */
export type SheetImport = Schemas['SheetImportDto'];
export type SheetImportDetail = Schemas['SheetImportDetailDto'];
export type SheetColumnMatch = Schemas['SheetColumnMatchDto'];
export type SheetField = Schemas['SheetFieldDto'];
export type SheetImportsQuery = QueryOf<'/api/v1/spreadsheets/imports'>;
export type SheetFormat = 'xlsx' | 'csv';
// rawasi:end spreadsheets
// rawasi:feature invoicing
/** Tax invoices and credit notes, the seller's legal details, and its unit with ZATCA. */
export type TaxInvoice = Schemas['TaxInvoiceDto'];
export type TaxInvoiceSummary = Schemas['TaxInvoiceSummaryDto'];
export type TaxInvoiceLine = Schemas['TaxInvoiceLineDto'];
export type SaveTaxInvoice = Schemas['SaveTaxInvoiceDto'];
export type TaxInvoiceBuyer = Schemas['TaxInvoiceBuyerDto'];
export type TaxCreditNote = Schemas['TaxCreditNoteDto'];
export type TaxInvoicesQuery = QueryOf<'/api/v1/invoicing/invoices'>;
export type ExemptionReason = Schemas['ExemptionReasonDto'];
export type ExemptionReasonQuery = QueryOf<'/api/v1/invoicing/invoices/exemption-reasons'>;
export type InvoicingSeller = Schemas['InvoicingSellerDto'];
export type UpdateInvoicingSeller = Schemas['UpdateInvoicingSellerDto'];
export type ZatcaState = Schemas['ZatcaStateDto'];
export type ConfigureZatca = Schemas['ConfigureZatcaDto'];
// rawasi:end invoicing
// rawasi:feature notifications
/** A person's bell and the notifications they choose; the staff's log of what was sent. */
export type InAppNotification = Schemas['NotificationDto'];
export type NotificationsQuery = QueryOf<'/api/v1/notifications'>;
export type NotificationPreference = Schemas['NotificationPreferenceDto'];
export type SetNotificationPreference = Schemas['SetNotificationPreferenceDto'];
export type NotificationDelivery = Schemas['NotificationDeliveryDto'];
export type NotificationDeliveriesQuery = QueryOf<'/api/v1/notifications/deliveries'>;
// rawasi:end notifications
// rawasi:feature assistant|visitor-chat|articles
/** The app's AI model, what it cost this month, and its limits. */
export type AiSettings = Schemas['AiSettingsDto'];
export type UpdateAiSettings = Schemas['UpdateAiSettingsDto'];
export type ListAiModels = Schemas['ListAiModelsDto'];
export type AiModels = Schemas['AiModelsDto'];
export type AiUsage = Schemas['AiUsageDto'];
export type UpdateAiLimits = Schemas['UpdateAiLimitsDto'];
// rawasi:end assistant|visitor-chat|articles
// rawasi:feature visitor-chat
/** The site's chat with its visitors: as the site draws it, as the team set it, and what was asked. */
export type ChatConfig = Schemas['ChatConfigDto'];
export type ChatStatus = Schemas['ChatStatusDto'];
export type AskChat = Schemas['AskChatDto'];
export type ChatAnswer = Schemas['ChatAnswerDto'];
export type SendChatRequest = Schemas['ChatRequestDto'];
export type ChatRequested = Schemas['ChatRequestedDto'];
export type ChatSettings = Schemas['ChatSettingsDto'];
export type UpdateChatSettings = Schemas['UpdateChatSettingsDto'];
export type VisitorChat = Schemas['VisitorChatDto'];
export type VisitorChatSummary = Schemas['VisitorChatSummaryDto'];
export type VisitorChatsQuery = QueryOf<'/api/v1/visitor-chat/chats'>;
// rawasi:end visitor-chat
// rawasi:feature articles
/** The articles that write themselves: what was written, the plan, and where ideas come from. */
export type Article = Schemas['ArticleDto'];
export type ArticleDetail = Schemas['ArticleDetailDto'];
export type ArticleState = Article['state'];
export type ArticlePage = Schemas['ArticlePageDto'];
export type ArticlePlan = Schemas['ArticlePlanDto'];
export type SaveArticlePlan = Schemas['SaveArticlePlanDto'];
export type ArticleSource = Schemas['ArticleSourceDto'];
export type CreateArticleSource = Schemas['CreateArticleSourceDto'];
export type UpdateArticleSource = Schemas['UpdateArticleSourceDto'];
export type WriteArticle = Schemas['WriteArticleDto'];
export type RewriteArticle = Schemas['RewriteArticleDto'];
export type ArticlesQuery = QueryOf<'/api/v1/cms/articles'>;
// rawasi:end articles
// rawasi:feature assistant
/** The assistant: my conversations, its answers, and the changes it proposes for my Yes. */
export type AssistantStatus = Schemas['AssistantStatusDto'];
export type AssistantConversation = Schemas['AssistantConversationDto'];
export type AssistantConversationSummary = Schemas['AssistantConversationSummaryDto'];
export type AssistantMessage = Schemas['AssistantMessageDto'];
export type AssistantReply = Schemas['AssistantReplyDto'];
export type AssistantProposal = Schemas['AssistantProposalDto'];
export type AssistantProposalResult = Schemas['AssistantProposalResultDto'];
// rawasi:end assistant
// rawasi:feature connections
/** The programs connected (Claude, ChatGPT, Gemini, other systems), and what each may do. */
export type Connection = Schemas['ConnectionDto'];
export type ConnectionOption = Schemas['ConnectionLookupDto'];
export type ConnectionMade = Schemas['ConnectionMadeDto'];
export type CreateConnection = Schemas['CreateConnectionDto'];
export type UpdateConnection = Schemas['UpdateConnectionDto'];
export type ConnectInfo = Schemas['ConnectInfoDto'];
export type ConnectionCall = Schemas['ConnectionCallDto'];
export type ConnectionCallsQuery = QueryOf<'/api/v1/connections/calls'>;
export type ApiReference = Schemas['ApiReferenceDto'];
export type ApiRoute = Schemas['ApiRouteDto'];
export type CreateOauthClient = Schemas['CreateOauthClientDto'];
export type OauthClientMade = Schemas['OauthClientMadeDto'];
export type OauthRequest = QueryOf<'/api/v1/oauth/request'>;
export type OauthRequestInfo = Schemas['OauthRequestInfoDto'];
export type OauthAllow = Schemas['OauthAllowDto'];
export type OauthAllowed = Schemas['OauthAllowedDto'];
// rawasi:end connections
// rawasi:feature whatsapp
export type WhatsAppNumber = Schemas['WhatsAppNumberDto'];
export type ConnectWhatsAppNumber = Schemas['ConnectWhatsAppNumberDto'];
export type WhatsAppConversation = Schemas['WhatsAppConversationDto'];
export type WhatsAppMessage = Schemas['WhatsAppMessageDto'];
export type SendWhatsAppMessage = Schemas['SendWhatsAppMessageDto'];
export type SentWhatsAppMessage = Schemas['SentWhatsAppMessageDto'];
// rawasi:end whatsapp
// rawasi:feature follow-ups
/** Who goes back to a record, and when: on the record itself, and in the list of them all. */
export type FollowUpState = Pick<
  Schemas['FollowUpDto'],
  'assignee' | 'dueOn' | 'isLate' | 'doneAt'
>;
export type FollowUp = Schemas['FollowUpDto'];
export type FollowUpCounts = Schemas['FollowUpCountsDto'];
export type FollowUpEntry = Schemas['FollowUpEntryDto'];
export type FollowUpAssigneeOption = Schemas['FollowUpAssigneeOptionDto'];
export type UpdateFollowUp = Schemas['UpdateFollowUpDto'];
export type FollowUpQuery = QueryOf<'/api/v1/follow-ups'>;
export type FollowUpStatus = NonNullable<FollowUpQuery['status']>;
export type FollowUpCountsQuery = QueryOf<'/api/v1/follow-ups/counts'>;
export type FollowUpAssigneeQuery = QueryOf<'/api/v1/follow-ups/assignees'>;
/** The record followed: its resource (`cms-messages`) and its id. */
export interface FollowedRecord {
  entityType: string;
  entityId: string;
}
// rawasi:end follow-ups

// rawasi:types — `pnpm rawasi make:page` adds each page's types above this line
// rawasi:feature payment-links

// Amounts asked of customers, each paid from its link.
export type PaymentLink = Schemas['PaymentLinkDto'];
export type PaymentLinkDetail = Schemas['PaymentLinkDetailDto'];
export type PaymentLinksQuery = QueryOf<'/api/v1/payment-links'>;
export type PaymentLinksSummary = Schemas['PaymentLinksSummaryDto'];
export type CreatePaymentLink = Schemas['CreatePaymentLinkDto'];
export type AskForRecord = Schemas['AskForRecordDto'];
export type SendPaymentLink = Schemas['SendPaymentLinkDto'];
export type RefundPaymentLink = Schemas['RefundPaymentLinkDto'];
export type PaymentRefund = Schemas['PaymentRefundDto'];
export type PaymentGatewaySettings = Schemas['PaymentGatewaySettingsDto'];
export type SavePaymentGateway = Schemas['SavePaymentGatewayDto'];
export type PaymentGatewayTest = Schemas['PaymentGatewayTestDto'];
export type PayPage = Schemas['PayPageDto'];
export type PayCheckout = Schemas['PayCheckoutDto'];
export type PayWay = Schemas['PayWayDto'];
export type StartCheckout = Schemas['StartCheckoutDto'];
// rawasi:end payment-links
// rawasi:feature webhooks
export type Webhook = Schemas['WebhookDto'];
export type WebhookWithSecret = Schemas['WebhookWithSecretDto'];
export type WebhookKind = Schemas['WebhookKindDto'];
export type CreateWebhook = Schemas['CreateWebhookDto'];
export type UpdateWebhook = Schemas['UpdateWebhookDto'];
export type WebhookTest = Schemas['WebhookTestDto'];
export type WebhookDelivery = Schemas['WebhookDeliveryDto'];
// rawasi:end webhooks
// rawasi:feature approvals

// Requests that need others to agree.
export type ApprovalRequest = Schemas['ApprovalRequestDto'];
export type ApprovalRequestDetail = Schemas['ApprovalRequestDetailDto'];
export type ApprovalRequestsQuery = QueryOf<'/api/v1/approvals/requests'>;
export type CreateApprovalRequest = Schemas['CreateApprovalRequestDto'];
export type DecideApproval = Schemas['DecideApprovalDto'];
export type ApprovalCounts = Schemas['ApprovalCountsDto'];
export type MyApprovalDelegation = Schemas['MyApprovalDelegationDto'];
export type SetApprovalDelegation = Schemas['SetApprovalDelegationDto'];
export type ApprovalType = Schemas['ApprovalTypeDto'];
export type ApprovalTypesQuery = QueryOf<'/api/v1/approvals/types'>;
export type CreateApprovalType = Schemas['CreateApprovalTypeDto'];
export type UpdateApprovalType = Schemas['UpdateApprovalTypeDto'];
export type ApprovalKind = Schemas['ApprovalKindDto'];
export type ApproverOption = Schemas['ApproverOptionDto'];
// rawasi:end approvals
