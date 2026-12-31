import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * The starter's features a project may leave out. Each brings its API module and tables, its
 * screens and words in the apps, its settings and what only it uses. Without any, the project is
 * its structure: the apps, the API's pipeline (settings, database, health, jobs, emails, errors)
 * and the shared packages.
 */
export type FeatureName =
  | 'accounts'
  | 'organizations'
  | 'billing'
  | 'cms'
  | 'marketing'
  | 'follow-ups'
  | 'approvals'
  | 'payment-links'
  | 'webhooks'
  | 'places'
  | 'audit'
  | 'attachments'
  | 'spreadsheets'
  | 'invoicing'
  | 'notifications'
  | 'assistant'
  | 'visitor-chat'
  | 'articles'
  | 'whatsapp'
  | 'connections';
export const FEATURE_NAMES: readonly FeatureName[] = [
  'accounts',
  'organizations',
  'billing',
  'cms',
  'marketing',
  'follow-ups',
  'approvals',
  'payment-links',
  'webhooks',
  'places',
  'audit',
  'attachments',
  'spreadsheets',
  'invoicing',
  'notifications',
  'assistant',
  'visitor-chat',
  'articles',
  'whatsapp',
  'connections',
];

export interface Feature {
  /** Folders and files only it has; one with a `*` is every entry of its folder matching it. */
  paths: readonly string[];
  /** Dependencies only it needs, by manifest (as the starter names them). */
  dependencies: Readonly<Record<string, readonly string[]>>;
  /** Scripts only it has, by manifest. */
  scripts?: Readonly<Record<string, readonly string[]>>;
  /** The API's routes it serves: the paths of openapi.json starting so. */
  routes: readonly string[];
  /** Those of them another feature is needed for too, by its name: gone when either is left out. */
  routesWith?: Partial<Readonly<Record<FeatureName, readonly string[]>>>;
  /** The features it cannot go without: it is kept only with them. */
  needs?: readonly FeatureName[];
  /**
   * What it adds to the API's document besides its routes: security schemes (and their place in
   * every operation), properties of schemas the other routes share (by schema), and what it lets
   * another route's list be asked for (query parameters, by the operation's id).
   */
  document?: {
    securitySchemes?: readonly string[];
    properties?: Readonly<Record<string, readonly string[]>>;
    parameters?: Readonly<Record<string, readonly string[]>>;
  };
}

export const FEATURES: Readonly<Record<FeatureName, Feature>> = {
  // People who sign in: accounts, sessions, password resets, two-step sign-in, the app's staff and
  // their roles, and the permission every route names. Without them the API's routes are open. The
  // made-up data to work with (`pnpm db:demo`) comes with them: the other features and the generated
  // modules add theirs to it.
  accounts: {
    paths: [
      'apps/api/src/modules/auth',
      'apps/api/src/modules/platform',
      'apps/api/src/modules/integrations',
      'apps/api/src/modules/problems',
      'apps/api/src/modules/trash',
      'apps/api/test/e2e/trash.e2e-spec.ts',
      'apps/web/src/features/problems',
      'apps/web/src/features/trash',
      'apps/web/src/lib/useReport*',
      'apps/api/test/e2e/problems.e2e-spec.ts',
      'apps/api/src/common/permissions.ts',
      'apps/api/src/common/permissions.spec.ts',
      'apps/api/src/common/passwords.ts',
      'apps/api/src/common/access.ts',
      'apps/api/src/common/request-locale.ts',
      'apps/api/src/common/authority.ts',
      'apps/api/prisma/demo',
      'apps/api/test/e2e/demo.e2e-spec.ts',
      'apps/api/src/database/name-search.ts',
      'apps/api/src/database/tests/name-search.spec.ts',
      'apps/api/test/e2e/auth.e2e-spec.ts',
      'apps/api/test/e2e/password.e2e-spec.ts',
      'apps/api/test/e2e/sessions.e2e-spec.ts',
      'apps/api/test/e2e/two-factor.e2e-spec.ts',
      'apps/api/test/e2e/passkeys.e2e-spec.ts',
      'apps/api/test/e2e/device.ts',
      'apps/api/test/e2e/users.e2e-spec.ts',
      'apps/api/test/e2e/staff-roles.e2e-spec.ts',
      'apps/api/test/e2e/integrations.e2e-spec.ts',
      'apps/api/prisma/migrations/20261214000001_roles',
      'apps/api/prisma/migrations/20261214000002_users',
      'apps/api/prisma/migrations/20261214000003_refresh_tokens',
      'apps/api/prisma/migrations/20261216000001_users_account',
      'apps/api/prisma/migrations/20261216000002_sessions',
      'apps/api/prisma/migrations/20261216000003_otp_challenges',
      'apps/api/prisma/migrations/20261216000004_recovery_codes',
      'apps/api/prisma/migrations/*_passkeys',
      'apps/api/prisma/migrations/20261218000007_roles_staff',
      'apps/api/prisma/migrations/20261222000001_role_permissions',
      'apps/api/prisma/migrations/20261219000008_search_key',
      'apps/api/prisma/migrations/20261219000009_users_search',
      'apps/api/prisma/migrations/20261219000014_arabic_collation',
      'apps/api/prisma/migrations/20261219000015_users_order',
      'apps/api/prisma/migrations/20261223000001_sound_key',
      'apps/api/prisma/migrations/20261223000002_users_sound',
      'apps/api/prisma/migrations/20261230000001_users_own_permissions',
      'apps/api/prisma/migrations/20261230000005_integrations',
      'apps/api/prisma/migrations/20261231000301_problems',
      'apps/api/prisma/migrations/20261231000302_trash',
      'apps/api/test/e2e/search-key.e2e-spec.ts',
      'apps/api/test/e2e/sound-key.e2e-spec.ts',
      'apps/api/test/e2e/arabic-input.e2e-spec.ts',
      'apps/api/test/e2e/odd-input.e2e-spec.ts',
      'apps/web/src/app/router.test.tsx',
      'apps/web/src/components/records',
      'apps/web/src/features/auth',
      'apps/web/src/features/account',
      'apps/web/src/features/platform',
      'apps/web/src/features/roles',
      'apps/web/src/features/integrations',
      'apps/web/src/features/settings',
      'apps/web/src/layout/settings.ts',
      'apps/web/e2e',
      'apps/mobile/src/app/sign-in.tsx',
      'apps/mobile/src/app/forgot-password.tsx',
      'apps/mobile/src/app/account',
      'apps/mobile/src/app/(tabs)/more.tsx',
      'apps/mobile/src/components/features/auth',
      'apps/mobile/src/components/features/account',
      'apps/mobile/src/hooks/useChangePasswordData*',
      'apps/mobile/src/hooks/useDevicesData*',
      'apps/mobile/src/hooks/useForgotPasswordData.ts',
      'apps/mobile/src/hooks/useMoreData*',
      'apps/mobile/src/hooks/useSession.ts',
      'apps/mobile/src/hooks/useSignInData.ts',
      'apps/mobile/src/hooks/useTwoFactorData*',
      'apps/mobile/src/services/storage',
      'apps/mobile/src/store/slices/sessions.slice.ts',
      'packages/api-client/src/session.ts',
      'packages/shared/src/users.ts',
      'packages/shared/src/users.test.ts',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/arabic',
        '@rawasi/nest-auth',
        '@rawasi/seed',
        '@rawasi/server',
        'jose',
        '@simplewebauthn/server',
        'qrcode',
        '@types/qrcode',
      ],
      'apps/web/package.json': ['@simplewebauthn/browser'],
    },
    scripts: { '_package.json': ['db:demo'], 'apps/api/package.json': ['db:demo'] },
    routes: ['/api/v1/auth', '/api/v1/platform', '/api/v1/integrations'],
  },
  // Customers as organizations: their members, roles, invitations and teams, each request acting
  // in one (x-organization-id). Without them, a person's keys are their staff role's.
  organizations: {
    paths: [
      'apps/api/src/modules/organizations',
      'apps/api/src/modules/members',
      'apps/api/src/modules/roles',
      'apps/api/src/modules/invitations',
      'apps/api/src/modules/teams',
      'apps/api/src/modules/trash/trash.controller.ts',
      'apps/api/src/modules/platform/organizations',
      'apps/api/src/modules/connections/platform-connections.controller.ts',
      'apps/api/src/common/organization.ts',
      'apps/api/src/common/plan-limits.ts',
      'apps/api/src/database/organization-lock.ts',
      'apps/api/prisma/demo/organizations.ts',
      'apps/api/test/e2e/organizations.e2e-spec.ts',
      'apps/api/test/e2e/members.e2e-spec.ts',
      'apps/api/test/e2e/roles.e2e-spec.ts',
      'apps/api/test/e2e/invitations.e2e-spec.ts',
      'apps/api/test/e2e/teams.e2e-spec.ts',
      'apps/api/test/e2e/connections-organizations.e2e-spec.ts',
      'apps/api/prisma/migrations/*_organization*',
      'apps/api/prisma/migrations/*_memberships',
      'apps/api/prisma/migrations/*_teams',
      'apps/api/prisma/migrations/*_team_members',
      'apps/api/prisma/migrations/*_invitations*',
      'apps/web/src/features/members',
      'apps/web/src/features/organization',
      'apps/web/src/features/teams',
      'apps/web/src/features/auth/InvitePage.tsx',
      'apps/web/src/features/auth/InvitePage.test.tsx',
      'apps/web/src/features/platform/OrganizationPage.tsx',
      'apps/web/src/features/platform/OrganizationsPage.tsx',
      'apps/web/src/features/platform/OrganizationsPage.test.tsx',
      'apps/mobile/src/app/(tabs)/members.tsx',
      'apps/mobile/src/app/members',
      'apps/mobile/src/components/features/members',
      'apps/mobile/src/components/features/home',
      'apps/mobile/src/hooks/useHomeData.ts',
      'apps/mobile/src/hooks/useInviteData.ts',
      'apps/mobile/src/hooks/useMemberFormData.ts',
      'apps/mobile/src/hooks/useMemberFormData.test.tsx',
      'apps/mobile/src/hooks/useMembersData.ts',
      'apps/mobile/src/store/slices/home.slice.ts',
      'apps/mobile/src/store/slices/members.slice.ts',
    ],
    dependencies: {
      'apps/api/package.json': ['@rawasi/nest-organizations'],
    },
    routes: [
      '/api/v1/organization',
      '/api/v1/organizations',
      '/api/v1/members',
      '/api/v1/roles',
      '/api/v1/invitations',
      '/api/v1/teams',
      '/api/v1/trash',
      '/api/v1/platform/organizations',
    ],
    needs: ['accounts'],
    document: {
      securitySchemes: ['organization'],
      properties: {
        SignUpDto: ['organizationName'],
        MeDto: ['organizations'],
        UserResponseDto: ['organizations'],
      },
    },
  },
  // Plans and subscriptions per organization, paid on the gateway's page, renewed every morning.
  billing: {
    paths: [
      'apps/api/src/modules/billing',
      'apps/api/src/payments',
      'apps/api/src/modules/integrations/common/gateway.ts',
      'apps/api/test/e2e/subscriptions.e2e-spec.ts',
      'apps/api/prisma/migrations/*_subscription',
      'apps/web/src/features/subscription',
      'apps/mobile/src/app/account/subscription.tsx',
      'apps/mobile/src/hooks/useSubscriptionData.ts',
      'apps/mobile/src/hooks/useSubscriptionData.test.tsx',
      'packages/shared/src/subscriptions.ts',
      'packages/shared/src/subscriptions.test.ts',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/nest-subscriptions',
        '@rawasi/payments',
        '@rawasi/subscriptions',
      ],
    },
    routes: ['/api/v1/subscriptions'],
    needs: ['organizations'],
  },
  // The site's content: pages, posts, media, menus and messages, edited in the web app and shown
  // by the public site.
  cms: {
    paths: [
      'apps/api/src/modules/cms',
      'apps/api/prisma/demo/site*',
      // Corrections to the words of a site already running (`pnpm db:texts`).
      'apps/api/prisma/content',
      'apps/api/prisma/update-texts.ts',
      'apps/api/test/e2e/cms-*',
      'apps/api/prisma/migrations/*_cms_',
      'apps/web/src/features/cms',
      'apps/web/e2e/cms.spec.ts',
      // Shared with attachments: kept while either is.
      'apps/api/src/storage',
      'apps/api/src/common/uploaded-name.ts',
      'apps/api/src/common/outside.ts',
      'apps/api/src/common/outside.spec.ts',
      'apps/api/src/common/outside.module.ts',
      'packages/shared/src/cms.ts',
      'packages/shared/src/site.ts',
      'packages/shared/src/site.test.ts',
      'packages/shared/src/studio.ts',
      'packages/shared/src/words.ts',
      'packages/shared/src/words.test.ts',
      'packages/strings/src/site.ts',
      'apps/mobile/src/app/site-messages',
      'apps/mobile/src/components/features/site-messages',
      'apps/mobile/src/hooks/useSiteMessagesData*',
      'apps/mobile/src/store/slices/site-messages.slice.ts',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/cms',
        '@rawasi/marketing',
        '@rawasi/storage',
        '@aws-sdk/client-s3',
        '@aws-sdk/s3-request-presigner',
      ],
      'apps/web/package.json': ['@rawasi/cms', '@rawasi/marketing'],
    },
    scripts: { '_package.json': ['db:texts'], 'apps/api/package.json': ['db:texts'] },
    routes: ['/api/v1/cms', '/api/v1/site'],
    needs: ['accounts'],
  },
  // What the adverts bring: the campaigns' pages, where each visit and request came from, what was
  // spent beside it, and the ad platforms told of each request whose visitor agreed. Without it the
  // site still has its tracking codes and asks its visitors first: those are the CMS's.
  marketing: {
    paths: [
      'apps/api/src/modules/marketing',
      'apps/api/prisma/demo/marketing.ts',
      'apps/api/test/e2e/marketing*',
      'apps/api/prisma/migrations/*_marketing',
      'apps/web/src/features/marketing',
      // Shared with the invoices: kept while either is.
      'apps/web/src/components/QrCode.tsx',
      'apps/site/app/components/SourceField*',
      'apps/site/app/lib/arrivals*',
      'apps/site/app/routes/arrival.ts',
    ],
    dependencies: {
      'apps/api/package.json': ['@rawasi/marketing'],
      'apps/web/package.json': ['@rawasi/marketing', 'qrcode', '@types/qrcode'],
    },
    routes: ['/api/v1/marketing', '/api/v1/site/marketing'],
    needs: ['cms'],
    document: {
      properties: {
        CreateCmsMessageDto: ['source'],
        SendCmsFormDto: ['source'],
        CmsMessageDto: ['source'],
        ChatRequestDto: ['source'],
      },
      parameters: { CmsMessages_list: ['channel'], CmsPages_list: ['campaign'] },
    },
  },
  // Whom the team goes back to: a record given to someone, the day it is gone back to, the notes on
  // it and what was decided, with a list of what waits and a word to whoever it was given to. The
  // site's messages are followed so; a record of the project's own joins them.
  'follow-ups': {
    paths: [
      'apps/api/src/modules/follow-ups',
      'apps/api/prisma/demo/site-follow-ups.ts',
      'apps/api/test/e2e/follow-ups.e2e-spec.ts',
      'apps/api/test/e2e/cms-follow-ups.e2e-spec.ts',
      'apps/api/prisma/migrations/*_follow_ups',
      'apps/web/src/features/follow-ups',
    ],
    dependencies: {},
    routes: ['/api/v1/follow-ups'],
    needs: ['accounts'],
    document: { properties: { CmsMessageDto: ['followUp'] } },
  },
  // What needs others to agree first: kinds of requests with who decides step by step, set by the
  // team, asked for by people or by a module for a record of its own.
  approvals: {
    paths: [
      'apps/api/src/modules/approvals',
      'apps/api/prisma/demo/approvals.ts',
      'apps/api/test/e2e/approvals.e2e-spec.ts',
      'apps/api/prisma/migrations/*_approvals',
      'apps/web/src/features/approvals',
      'packages/shared/src/approvals*',
      'apps/mobile/src/app/approvals',
      'apps/mobile/src/components/features/approvals',
      'apps/mobile/src/hooks/useApprovalsData*',
      'apps/mobile/src/store/slices/approvals.slice.ts',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/approvals'] },
    routes: ['/api/v1/approvals'],
    needs: ['accounts'],
  },
  // Amounts asked of customers, each paid from a link through the gateway of whoever asks (their own
  // keys), written down when it came another way, and given back. A module's record joins them.
  'payment-links': {
    paths: [
      'apps/api/src/modules/payment-links',
      'apps/api/src/modules/integrations/common/gateway.ts',
      'apps/api/src/modules/invoicing/invoice-payments.ts',
      'apps/api/prisma/demo/payment-links.ts',
      'apps/api/test/e2e/payment-links.e2e-spec.ts',
      'apps/api/prisma/migrations/*_payment_links',
      'apps/web/src/features/payment-links',
      'apps/web/src/components/CopyField.tsx',
      'packages/shared/src/payment-links*',
      'apps/mobile/src/app/payment-links',
      'apps/mobile/src/components/features/payment-links',
      'apps/mobile/src/hooks/usePaymentLinksData*',
      'apps/mobile/src/store/slices/payment-links.slice.ts',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/payments'] },
    routes: ['/api/v1/payment-links'],
    needs: ['accounts'],
  },
  // Other systems told of what happens (a link paid, an invoice issued, a generated module's records):
  // where to and of what is the team's to say, each delivery signed and tried again.
  webhooks: {
    paths: [
      'apps/api/src/modules/webhooks',
      'apps/api/test/e2e/webhooks.e2e-spec.ts',
      'apps/api/prisma/migrations/*_webhooks',
      'apps/web/src/features/webhooks',
      'apps/web/src/components/CopyField.tsx',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/webhooks'] },
    routes: ['/api/v1/webhooks'],
    needs: ['accounts'],
  },
  // What an address is made of, in Arabic and in English: the countries, and the Kingdom's regions,
  // governorates and cities, added by the seed (from @rawasi/seed) and picked from by any form.
  places: {
    paths: [
      'apps/api/src/modules/places',
      'apps/api/prisma/places.ts',
      'apps/api/prisma/demo/places.ts',
      'apps/api/test/e2e/places.e2e-spec.ts',
      'apps/api/prisma/migrations/*_places',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/seed'] },
    routes: ['/api/v1/countries', '/api/v1/regions', '/api/v1/governorates', '/api/v1/cities'],
    needs: ['accounts'],
  },
  // Who changed what and when: the audit_logs table, AUDIT for the services (make:module writes
  // it into each new module), the log's page. Its entries name the person who acted.
  audit: {
    paths: [
      'apps/api/src/modules/audit',
      'apps/api/src/common/held-list*',
      'apps/api/src/common/request-locale.ts',
      'apps/api/test/e2e/audit.e2e-spec.ts',
      'apps/api/prisma/migrations/*_audit_logs',
      'apps/web/src/features/audit',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/audit'] },
    routes: ['/api/v1/audit'],
    needs: ['accounts'],
  },
  // Files attached to any record (PDFs, images): the attachments table, its routes, the files
  // kept in STORAGE_DRIVER (shared with the CMS), the web's <Attachments> (in generated forms).
  attachments: {
    paths: [
      'apps/api/src/modules/attachments',
      'apps/api/src/storage',
      'apps/api/src/common/uploaded-name.ts',
      'apps/api/test/e2e/attachments.e2e-spec.ts',
      'apps/api/prisma/migrations/*_attachments',
      'apps/web/src/components/Attachments.tsx',
      'apps/web/src/components/Attachments.test.tsx',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/storage',
        '@aws-sdk/client-s3',
        '@aws-sdk/s3-request-presigner',
      ],
    },
    routes: ['/api/v1/attachments'],
    needs: ['accounts'],
  },
  // Lists in and out as CSV and Excel files: the import's tables, its jobs and routes, the web's
  // import dialog and export button; make:module gives each new module its sheet and GET /export.
  spreadsheets: {
    paths: [
      'apps/api/src/modules/spreadsheets',
      'apps/api/src/common/request-locale.ts',
      'apps/api/src/common/uploaded-name.ts',
      'apps/api/src/database/newest-first.ts',
      'apps/api/test/e2e/spreadsheets.e2e-spec.ts',
      'apps/api/prisma/migrations/*_sheet_imports',
      'apps/web/src/components/sheets',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/spreadsheets'] },
    routes: ['/api/v1/spreadsheets'],
    needs: ['accounts'],
  },
  // Saudi tax invoices and credit notes: drafts, issuing (numbers without gaps, the QR), the
  // seller's legal details, and its unit with ZATCA (phase 2: connected with the OTP, documents
  // signed and cleared or reported by the zatca-submit job).
  invoicing: {
    paths: [
      'apps/api/src/modules/invoicing',
      'apps/api/src/common/held-list*',
      'apps/api/test/e2e/invoicing.e2e-spec.ts',
      'apps/api/test/e2e/invoicing-zatca.e2e-spec.ts',
      'apps/api/prisma/migrations/*_invoicing',
      'apps/web/src/features/invoicing',
      'apps/web/src/components/QrCode.tsx',
      'apps/mobile/src/app/invoicing',
      'apps/mobile/src/components/features/invoicing',
      'apps/mobile/src/hooks/useTaxInvoicesData*',
      'apps/mobile/src/store/slices/tax-invoices.slice.ts',
      'apps/mobile/src/services/share-file*',
      'packages/shared/src/invoicing*',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/zatca',
        '@rawasi/invoicing',
        '@rawasi/pdf',
        'puppeteer-core',
      ],
      'apps/web/package.json': ['qrcode', '@types/qrcode'],
      'apps/mobile/package.json': ['expo-file-system', 'expo-sharing'],
    },
    routes: ['/api/v1/invoicing'],
    needs: ['accounts'],
  },
  // In-app notifications (the bell), what each person turns off by channel, and the log of every
  // message sent (masked) for the staff: the Notifier writes to all three.
  notifications: {
    paths: [
      'apps/api/src/modules/notifications',
      'apps/api/test/e2e/notifications.e2e-spec.ts',
      'apps/api/prisma/migrations/*_notifications',
      'apps/api/prisma/migrations/*_push_devices',
      'apps/web/src/features/notifications',
      'apps/mobile/src/app/notifications.tsx',
      'apps/mobile/src/app/account/notifications.tsx',
      'apps/mobile/src/components/features/notifications',
      'apps/mobile/src/hooks/useNotificationsData*',
      'apps/mobile/src/store/slices/notifications.slice.ts',
      'apps/mobile/src/services/push*',
    ],
    dependencies: { 'apps/mobile/package.json': ['expo-notifications', 'expo-device'] },
    routes: ['/api/v1/notifications'],
    needs: ['accounts'],
  },
  // The assistant: it reads through the API's routes as the person (@rawasi/mcp's tools), answers
  // with the app's AI model (@rawasi/ai), and proposes changes the person confirms.
  assistant: {
    paths: [
      'apps/api/src/modules/assistant',
      // Shared with the connections: kept while either is.
      'apps/api/src/common/api-tools.ts',
      'apps/api/test/e2e/assistant.e2e-spec.ts',
      'apps/api/prisma/migrations/*_assistant',
      'apps/web/src/features/assistant',
      'apps/mobile/src/app/assistant.tsx',
      'apps/mobile/src/hooks/useAssistantData*',
      // The AI model, its cost and its limits: shared by what calls it, kept while any does.
      'apps/api/src/modules/ai',
      'apps/api/test/e2e/ai.e2e-spec.ts',
      'apps/api/prisma/migrations/*_ai_',
      'apps/web/src/features/ai',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/ai', '@rawasi/mcp'] },
    routes: ['/api/v1/assistant', '/api/v1/ai'],
    needs: ['accounts'],
  },
  // The site's chat with its visitors: answered by the app's AI model from what the site publishes, a
  // name and a mobile left in it a message like a form's; what was asked, for the team, 90 days.
  'visitor-chat': {
    paths: [
      'apps/api/src/modules/visitor-chat',
      // What the site publishes, as the model reads it: shared with the articles.
      'apps/api/src/modules/site-knowledge',
      'apps/api/test/e2e/visitor-chat.e2e-spec.ts',
      'apps/api/prisma/migrations/*_visitor_chat',
      'apps/web/src/features/visitor-chat',
      'apps/site/app/components/chat',
      'apps/site/app/lib/chat*',
      'apps/site/app/lib/overlay.ts',
      'apps/site/app/routes/chat*',
      // The AI model, its cost and its limits: shared by what calls it, kept while any does.
      'apps/api/src/modules/ai',
      'apps/api/test/e2e/ai.e2e-spec.ts',
      'apps/api/prisma/migrations/*_ai_',
      'apps/web/src/features/ai',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/ai'] },
    routes: ['/api/v1/visitor-chat', '/api/v1/site/chat', '/api/v1/ai'],
    needs: ['cms'],
  },
  // The articles that write themselves: a plan, the pages, links and topics they come from, each a
  // post the app's AI model wrote and the API checked, for a person to publish (or by itself).
  articles: {
    paths: [
      'apps/api/src/modules/articles',
      'apps/api/src/modules/site-knowledge',
      'apps/api/test/e2e/articles.e2e-spec.ts',
      'apps/api/prisma/migrations/*_articles',
      'apps/web/src/features/articles',
      // The AI model, its cost and its limits: shared by what calls it, kept while any does.
      'apps/api/src/modules/ai',
      'apps/api/test/e2e/ai.e2e-spec.ts',
      'apps/api/prisma/migrations/*_ai_',
      'apps/web/src/features/ai',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/ai'] },
    routes: ['/api/v1/cms/articles', '/api/v1/ai'],
    needs: ['cms'],
  },
  // WhatsApp: each organization's own Business number (its token sealed), the conversations with
  // its customers and the replies (@rawasi/nest-whatsapp), and Meta's signed webhook.
  whatsapp: {
    paths: [
      'apps/api/src/modules/whatsapp',
      'apps/api/test/e2e/whatsapp.e2e-spec.ts',
      'apps/api/prisma/migrations/*_whatsapp',
      'apps/web/src/features/whatsapp',
      'apps/mobile/src/app/whatsapp',
      'apps/mobile/src/components/features/whatsapp',
      'apps/mobile/src/hooks/useWhatsAppData*',
      'apps/mobile/src/store/slices/whatsapp.slice.ts',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/nest-whatsapp', '@rawasi/whatsapp'] },
    routes: ['/api/v1/whatsapp'],
    needs: ['organizations'],
  },
  // Outside programs (Claude, ChatGPT, Gemini, the company's other systems) working for a person:
  // the MCP server over the API's own routes (@rawasi/mcp), signing in by OAuth, keys, the API
  // documented for whoever writes to it, and the log of what each program asked for.
  connections: {
    paths: [
      'apps/api/src/modules/connections',
      'apps/api/src/common/api-tools.ts',
      'apps/api/test/e2e/connections*',
      'apps/api/test/e2e/programs.ts',
      'apps/api/prisma/migrations/*_connections',
      'apps/web/src/features/connections',
      'apps/web/src/components/CopyField.tsx',
      'apps/site/app/lib/well-known*',
      'apps/site/app/routes/well-known.ts',
    ],
    dependencies: { 'apps/api/package.json': ['@rawasi/mcp'] },
    routes: ['/api/v1/connections', '/api/v1/oauth'],
    routesWith: { organizations: ['/api/v1/platform/connections'] },
    needs: ['accounts'],
    document: { properties: { AuditEntryDto: ['via'] } },
  },
};

// A block's name is a feature, or several joined by `|`: the block stays while any of them does.
const START = /rawasi:feature ([a-z][a-z-]*(?:\|[a-z][a-z-]*)*)/;
const END = /rawasi:end ([a-z][a-z-]*(?:\|[a-z][a-z-]*)*)/;

export class FeatureMarkerError extends Error {}

/**
 * A file's text with its feature blocks settled: between `rawasi:feature <name>` and
 * `rawasi:end <name>` (in any comment), the lines stay when `<name>` is kept and go when it is
 * left out (`a|b`: kept while either is); the two marker lines go either way. A block may sit
 * inside another (an organizations line in an accounts model): its lines stay only while both
 * do, and it ends before the one around it. Blank lines left doubled by a removal become one.
 * `undefined` when the text has no marker.
 */
export function settleFeatures(
  text: string,
  kept: (name: string) => boolean,
  file = 'the file',
): string | undefined {
  if (!START.test(text)) {
    if (END.test(text)) throw new FeatureMarkerError(`${file}: rawasi:end without its start`);
    return undefined;
  }
  const out: string[] = [];
  const open: { name: string; keep: boolean; line: number }[] = [];
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const start = START.exec(line)?.[1];
    const end = END.exec(line)?.[1];
    if (start) {
      open.push({ name: start, keep: start.split('|').some((n) => kept(n)), line: i + 1 });
      return;
    }
    if (end) {
      const inner = open.at(-1);
      if (!inner)
        throw new FeatureMarkerError(`${file}:${i + 1}: rawasi:end ${end} without its start`);
      if (inner.name !== end)
        throw new FeatureMarkerError(
          `${file}:${i + 1}: rawasi:end ${end} while ${inner.name} (line ${inner.line}) is open`,
        );
      open.pop();
      return;
    }
    if (open.every((b) => b.keep)) out.push(line);
  });
  const unended = open.at(-1);
  if (unended)
    throw new FeatureMarkerError(
      `${file}:${unended.line}: rawasi:feature ${unended.name} never ends`,
    );
  const settled: string[] = [];
  for (const line of out) {
    const blank = line.trim() === '';
    if (blank && settled.length > 0 && settled[settled.length - 1]!.trim() === '') continue;
    settled.push(line);
  }
  // One newline at the end, as the file had.
  while (
    settled.length > 1 &&
    settled[settled.length - 1] === '' &&
    settled[settled.length - 2]!.trim() === ''
  )
    settled.pop();
  return settled.join('\n');
}

/** The entries `pattern` names under `root`: one path, or a folder's entries matching it. */
export function matchPaths(root: string, pattern: string): string[] {
  if (!pattern.includes('*')) return existsSync(join(root, pattern)) ? [pattern] : [];
  const dir = dirname(pattern);
  if (!existsSync(join(root, dir))) return [];
  // `*` is any text; the name may go on past the pattern (`*_cms_` is every `…_cms_media`).
  const name = new RegExp(
    `^${basename(pattern)
      .split('*')
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')}`,
  );
  return readdirSync(join(root, dir))
    .filter((e) => name.test(e))
    .map((e) => join(dir, e));
}

/** Whether an OpenAPI path is one of the routes (a prefix, at a segment's end). */
const under = (path: string, routes: readonly string[]) =>
  routes.some((r) => path === r || path.startsWith(`${r}/`));

/** Every `#/components/schemas/<name>` reachable from `value`, through the schemas themselves. */
function schemasReachedFrom(value: unknown, schemas: Record<string, unknown>): Set<string> {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      for (const [k, child] of Object.entries(v)) {
        const name =
          k === '$ref' && typeof child === 'string'
            ? /^#\/components\/schemas\/(.+)$/.exec(child)?.[1]
            : undefined;
        if (name !== undefined) {
          if (!found.has(name)) {
            found.add(name);
            walk(schemas[name]);
          }
        } else walk(child);
      }
    }
  };
  walk(value);
  return found;
}

export interface OpenApiDocument {
  paths: Record<string, Record<string, { operationId?: string } & Record<string, unknown>>>;
  components?: { schemas?: Record<string, unknown> } & Record<string, unknown>;
  [key: string]: unknown;
}

export interface OpenApiCut {
  document: OpenApiDocument;
  /** What went: the paths, their operations, and the schemas only they used. */
  paths: string[];
  operations: string[];
  schemas: string[];
  /** The properties taken out of the schemas that stay, by schema. */
  properties: Record<string, string[]>;
  /** The query parameters taken out of the operations that stay, by operation. */
  parameters: Record<string, string[]>;
}

/** What a feature adds to the document besides its routes (`Feature.document`). */
export type DocumentEdits = NonNullable<Feature['document']>;

/** What the features left out would have added to the document, together. */
export function documentEdits(off: readonly FeatureName[]): Required<DocumentEdits> {
  const all = off.map((f) => FEATURES[f].document ?? {});
  /** Two features may add to the same schema: both their lists are its. */
  const joined = (part: 'properties' | 'parameters') => {
    const lists: Record<string, string[]> = {};
    for (const edits of all)
      for (const [name, added] of Object.entries(edits[part] ?? {}))
        lists[name] = [...(lists[name] ?? []), ...added];
    return lists;
  };
  return {
    securitySchemes: all.flatMap((edits) => edits.securitySchemes ?? []),
    properties: joined('properties'),
    parameters: joined('parameters'),
  };
}

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/**
 * The API's document without the routes given (their paths), the properties, query parameters and
 * security schemes in `edits`, and the schemas only they reached. A schema no route reached (and
 * what it points at) stays, as it was.
 */
export function cutOpenApi(
  document: OpenApiDocument,
  routes: readonly string[],
  edits: DocumentEdits = {},
): OpenApiCut {
  const doc = structuredClone(document);
  const schemas = doc.components?.schemas ?? {};
  const roots = (d: OpenApiDocument) => [
    d.paths,
    Object.fromEntries(Object.entries(d.components ?? {}).filter(([k]) => k !== 'schemas')),
  ];
  const reachedBefore = schemasReachedFrom(roots(doc), schemas);
  const unreached = Object.keys(schemas).filter((s) => !reachedBefore.has(s));

  const gone = Object.keys(doc.paths).filter((p) => under(p, routes));
  const operations = gone.flatMap((p) =>
    Object.values(doc.paths[p]!)
      .map((op) => op.operationId)
      .filter((id): id is string => typeof id === 'string'),
  );
  for (const p of gone) delete doc.paths[p];

  const properties: Record<string, string[]> = {};
  for (const [name, props] of Object.entries(edits.properties ?? {})) {
    const schema = schemas[name] as
      { properties?: Record<string, unknown>; required?: string[] } | undefined;
    const taken = props.filter((p) => schema?.properties?.[p] !== undefined);
    if (!schema || taken.length === 0) continue;
    for (const p of taken) delete schema.properties![p];
    if (schema.required) {
      schema.required = schema.required.filter((r) => !taken.includes(r));
      if (schema.required.length === 0) delete schema.required;
    }
    properties[name] = taken;
  }

  const parameters: Record<string, string[]> = {};
  for (const item of Object.values(doc.paths))
    for (const method of METHODS) {
      const op = item[method] as
        { operationId?: string; parameters?: { name?: string; in?: string }[] } | undefined;
      const names = edits.parameters?.[op?.operationId ?? ''];
      if (!op?.parameters || !names) continue;
      const taken = op.parameters.filter((p) => p.in === 'query' && names.includes(p.name ?? ''));
      if (taken.length === 0) continue;
      op.parameters = op.parameters.filter((p) => !taken.includes(p));
      parameters[op.operationId!] = taken.map((p) => p.name!);
    }

  const schemes = edits.securitySchemes ?? [];
  if (schemes.length > 0) {
    const defined = doc.components?.securitySchemes as Record<string, unknown> | undefined;
    for (const name of schemes) delete defined?.[name];
    for (const item of Object.values(doc.paths))
      for (const method of METHODS) {
        const op = item[method] as { security?: Record<string, unknown>[] } | undefined;
        if (!op?.security) continue;
        op.security = op.security
          .map((s) => Object.fromEntries(Object.entries(s).filter(([k]) => !schemes.includes(k))))
          .filter((s) => Object.keys(s).length > 0);
        if (op.security.length === 0) delete op.security;
      }
  }

  const reachedAfter = schemasReachedFrom(
    [...roots(doc), unreached.map((s) => ({ $ref: `#/components/schemas/${s}` }))],
    schemas,
  );
  const goneSchemas = Object.keys(schemas).filter(
    (s) => reachedBefore.has(s) && !reachedAfter.has(s),
  );
  for (const s of goneSchemas) delete schemas[s];
  return { document: doc, paths: gone, operations, schemas: goneSchemas, properties, parameters };
}

/**
 * The entries of a block at `indent` spaces (its lines from `from` to `to`, exclusive), with the
 * comment lines just before each: `{ key, start, end }` (end exclusive).
 */
function entriesOf(lines: string[], from: number, to: number, indent: number) {
  const pad = ' '.repeat(indent);
  const entries: { key: string; start: number; end: number }[] = [];
  let commentStart: number | undefined;
  for (let i = from; i < to; i++) {
    const line = lines[i]!;
    if (!line.startsWith(pad) || line[indent] === ' ') continue;
    const rest = line.slice(indent);
    if (rest.startsWith('/**')) {
      commentStart ??= i;
      continue;
    }
    const key = /^("[^"]+"|[A-Za-z_$][\w$]*)\??:/.exec(rest)?.[1];
    if (!key) continue;
    let end = i + 1;
    if (rest.endsWith('{')) {
      while (end < to && lines[end] !== `${pad}};`) end++;
      end++;
    }
    entries.push({ key: key.replace(/^"|"$/g, ''), start: commentStart ?? i, end });
    commentStart = undefined;
    i = end - 1;
  }
  return entries;
}

/** The line where `opening` is (from `from`), and the line closing it at the same indent. */
function blockOf(lines: string[], opening: string, closing: string, from = 0) {
  const start = lines.indexOf(opening, from);
  if (start < 0) return undefined;
  const end = lines.indexOf(closing, start + 1);
  return end < 0 ? undefined : { start, end };
}

/**
 * openapi-typescript's types (packages/api-types/src/schema.d.ts) without what `cutOpenApi`
 * took out: the paths, the schemas, the operations, the properties and the query parameters, each
 * with its comment. The result is the file the generator writes for the cut document.
 */
export function cutTypes(
  text: string,
  cut: Pick<OpenApiCut, 'paths' | 'operations' | 'schemas'> &
    Partial<Pick<OpenApiCut, 'properties' | 'parameters'>>,
) {
  const lines = text.split('\n');
  const drop = new Set<number>();
  const take = (
    block: { start: number; end: number } | undefined,
    indent: number,
    names: string[],
  ) => {
    if (!block) return;
    const wanted = new Set(names);
    for (const e of entriesOf(lines, block.start + 1, block.end, indent))
      if (wanted.has(e.key)) for (let i = e.start; i < e.end; i++) drop.add(i);
  };
  take(blockOf(lines, 'export interface paths {', '}'), 4, cut.paths);
  const components = blockOf(lines, 'export interface components {', '}');
  const schemas = components && blockOf(lines, '    schemas: {', '    };', components.start);
  take(schemas, 8, cut.schemas);
  // A property of a schema that stays: its line (and comment) inside the schema's block.
  if (schemas)
    for (const e of entriesOf(lines, schemas.start + 1, schemas.end, 8)) {
      const props = cut.properties?.[e.key];
      if (!props) continue;
      // Past the schema's own comment, to the line that opens it.
      let open = e.start;
      while (lines[open]!.startsWith('        /**') || lines[open]![8] === ' ') open++;
      take({ start: open, end: e.end - 1 }, 12, props);
    }
  const operations = blockOf(lines, 'export interface operations {', '}');
  take(operations, 4, cut.operations);
  // A parameter of an operation that stays: its line (and comment) inside the operation's query.
  if (operations)
    for (const e of entriesOf(lines, operations.start + 1, operations.end, 4)) {
      const names = cut.parameters?.[e.key];
      const query = names && blockOf(lines, '            query?: {', '            };', e.start);
      if (!query || query.end > e.end) continue;
      take(query, 16, names);
      // None left: openapi-typescript writes `query?: never;`.
      const left = lines.slice(query.start + 1, query.end).some((_, i) => {
        return !drop.has(query.start + 1 + i);
      });
      if (left) continue;
      lines[query.start] = '            query?: never;';
      drop.add(query.end);
    }
  // No schema left: openapi-typescript writes `schemas: never;`.
  if (schemas && schemas.end > schemas.start + 1) {
    let empty = true;
    for (let i = schemas.start + 1; i < schemas.end; i++) if (!drop.has(i)) empty = false;
    if (empty) {
      lines[schemas.start] = '    schemas: never;';
      drop.add(schemas.end);
    }
  }
  return lines.filter((_, i) => !drop.has(i)).join('\n');
}

/**
 * Leaves the features not chosen out of the project at `target`: their folders and files, their
 * dependencies and scripts, their blocks in every text file (the chosen ones keep theirs, without the marker
 * lines), and their routes in apps/api/openapi.json and the types made from it. `texts` lists the
 * project's text files. Runs on the starter's names (`_package.json`, before the renames).
 */
export function settleProject(
  target: string,
  features: readonly FeatureName[],
  texts: readonly string[],
) {
  const off = FEATURE_NAMES.filter((f) => !features.includes(f));
  // What several features share (the storage, its packages) stays while any of them is kept.
  const keptPaths = new Set(features.flatMap((f) => FEATURES[f].paths));
  const keptDeps = new Set(
    features.flatMap((f) =>
      Object.entries(FEATURES[f].dependencies).flatMap(([m, deps]) => deps.map((d) => `${m}:${d}`)),
    ),
  );
  for (const f of off)
    for (const pattern of FEATURES[f].paths)
      if (!keptPaths.has(pattern))
        for (const path of matchPaths(target, pattern))
          rmSync(join(target, path), { recursive: true, force: true });

  for (const f of off) {
    const { dependencies, scripts = {} } = FEATURES[f];
    for (const manifest of new Set([...Object.keys(dependencies), ...Object.keys(scripts)])) {
      const file = join(target, manifest);
      if (!existsSync(file)) continue;
      const pkg = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Record<string, string>>;
      for (const field of ['dependencies', 'devDependencies'])
        for (const d of dependencies[manifest] ?? [])
          if (!keptDeps.has(`${manifest}:${d}`)) delete pkg[field]?.[d];
      for (const name of scripts[manifest] ?? []) delete pkg.scripts?.[name];
      writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
    }
  }

  for (const file of texts) {
    if (!existsSync(file)) continue;
    const settled = settleFeatures(
      readFileSync(file, 'utf8'),
      (name) => {
        if (!(FEATURE_NAMES as readonly string[]).includes(name))
          throw new FeatureMarkerError(`${file}: rawasi:feature ${name} is not a feature`);
        return features.includes(name as FeatureName);
      },
      file,
    );
    if (settled !== undefined) writeFileSync(file, settled);
  }

  // Routes several features serve (the AI model's) stay while any of them is kept.
  const keptRoutes = new Set(features.flatMap((f) => FEATURES[f].routes));
  const both = FEATURE_NAMES.flatMap((f) =>
    Object.entries(FEATURES[f].routesWith ?? {})
      .filter(([other]) => off.includes(f) || off.includes(other as FeatureName))
      .flatMap(([, routes]) => routes),
  );
  const routes = [
    ...off.flatMap((f) => FEATURES[f].routes).filter((r) => !keptRoutes.has(r)),
    ...both,
  ];
  const openapi = join(target, 'apps/api/openapi.json');
  if (off.length === 0 || !existsSync(openapi)) return;
  const cut = cutOpenApi(
    JSON.parse(readFileSync(openapi, 'utf8')) as OpenApiDocument,
    routes,
    documentEdits(off),
  );
  writeFileSync(openapi, JSON.stringify(cut.document, null, 2) + '\n');
  const types = join(target, 'packages/api-types/src/schema.d.ts');
  if (existsSync(types)) writeFileSync(types, cutTypes(readFileSync(types, 'utf8'), cut));
}
