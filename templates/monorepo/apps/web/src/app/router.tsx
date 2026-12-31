import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
// rawasi:feature accounts
import { RequireAuth } from '@/features/auth/RequireAuth';
// rawasi:end accounts
import { AppError, PageError } from '@/features/PageError';
import { AppShell } from '@/layout/AppShell';
import { loadPage } from '@/lib/loadPage';

/**
 * Each page is its own chunk, fetched the first time it is opened; the router keeps the current
 * page on screen until the next one has arrived. The shell loads with the app, and so do the error
 * pages: they show when a chunk did not arrive. A new page: its route here, its link in
 * `layout/links.ts`, its words in `@starter/strings`.
 */
const page =
  <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  async () => ({ Component: (await loadPage(load))[name] });
// rawasi:feature accounts

type Page = ReturnType<typeof page>;
/** A list, and each of its records on a page of its own: a new one, and one opened from the list. */
const records = (path: string, list: Page, record: Page): RouteObject[] => [
  { path, lazy: list },
  { path: `${path}/new`, lazy: record },
  { path: `${path}/:id`, lazy: record },
];
// rawasi:end accounts
// rawasi:feature connections
/** The programs of one kind: those that work now, how to connect one, the API and what they did. */
const programs = (path: string): RouteObject[] => [
  ...records(
    path,
    page(() => import('@/features/connections/ProgramsPage'), 'ProgramsPage'),
    page(() => import('@/features/connections/ProgramPage'), 'ProgramPage'),
  ),
  {
    path: `${path}/connect`,
    lazy: page(() => import('@/features/connections/ConnectPage'), 'ConnectPage'),
  },
  { path: `${path}/api`, lazy: page(() => import('@/features/connections/ApiPage'), 'ApiPage') },
  {
    path: `${path}/calls`,
    lazy: page(() => import('@/features/connections/CallsPage'), 'CallsPage'),
  },
];
// rawasi:end connections

/** The app's pages, inside the shell (with accounts, for the signed-in). */
const pages: RouteObject[] = [
  { index: true, lazy: page(() => import('@/features/home/HomePage'), 'HomePage') },
  // rawasi:feature organizations
  // The organization the person acts in.
  { path: 'members', lazy: page(() => import('@/features/members/MembersPage'), 'MembersPage') },
  {
    path: 'members/invite',
    lazy: page(() => import('@/features/members/InvitePage'), 'InvitePage'),
  },
  { path: 'members/:id', lazy: page(() => import('@/features/members/MemberPage'), 'MemberPage') },
  {
    path: 'members/:id/permissions',
    lazy: page(() => import('@/features/members/MemberAccessPage'), 'MemberAccessPage'),
  },
  ...records(
    'teams',
    page(() => import('@/features/teams/TeamsPage'), 'TeamsPage'),
    page(() => import('@/features/teams/TeamPage'), 'TeamPage'),
  ),
  ...records(
    'roles',
    page(() => import('@/features/roles/RolesPage'), 'RolesPage'),
    page(() => import('@/features/roles/RolePage'), 'RolePage'),
  ),
  // rawasi:end organizations
  // rawasi:feature billing
  {
    path: 'subscription',
    lazy: page(() => import('@/features/subscription/SubscriptionPage'), 'SubscriptionPage'),
  },
  // rawasi:end billing
  // rawasi:feature organizations
  {
    path: 'organization',
    lazy: page(() => import('@/features/organization/OrganizationPage'), 'OrganizationPage'),
  },
  // rawasi:end organizations
  // rawasi:feature audit
  { path: 'audit', lazy: page(() => import('@/features/audit/AuditPage'), 'AuditPage') },
  // rawasi:end audit
  // rawasi:feature invoicing
  {
    path: 'invoicing',
    lazy: page(() => import('@/features/invoicing/InvoicesPage'), 'InvoicesPage'),
  },
  {
    path: 'invoicing/new',
    lazy: page(() => import('@/features/invoicing/InvoiceFormPage'), 'InvoiceFormPage'),
  },
  {
    path: 'invoicing/settings',
    lazy: page(() => import('@/features/invoicing/InvoicingSettingsPage'), 'InvoicingSettingsPage'),
  },
  {
    path: 'invoicing/:id',
    lazy: page(() => import('@/features/invoicing/InvoicePage'), 'InvoicePage'),
  },
  {
    path: 'invoicing/:id/edit',
    lazy: page(() => import('@/features/invoicing/InvoiceFormPage'), 'InvoiceFormPage'),
  },
  // rawasi:end invoicing
  // rawasi:feature notifications
  {
    path: 'notifications',
    lazy: page(() => import('@/features/notifications/NotificationsPage'), 'NotificationsPage'),
  },
  {
    path: 'platform/notifications',
    lazy: page(() => import('@/features/notifications/DeliveriesPage'), 'DeliveriesPage'),
  },
  // rawasi:end notifications
  // rawasi:feature assistant|visitor-chat|articles
  // The AI model the app uses, and what it costs.
  { path: 'ai/model', lazy: page(() => import('@/features/ai/AiModelPage'), 'AiModelPage') },
  { path: 'ai/usage', lazy: page(() => import('@/features/ai/AiUsagePage'), 'AiUsagePage') },
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature visitor-chat
  // What visitors asked the site's chat, and how it is set.
  {
    path: 'visitor-chat',
    lazy: page(() => import('@/features/visitor-chat/VisitorChatsPage'), 'VisitorChatsPage'),
  },
  {
    path: 'visitor-chat/:id',
    lazy: page(() => import('@/features/visitor-chat/VisitorChatPage'), 'VisitorChatPage'),
  },
  {
    path: 'ai/visitor-chat',
    lazy: page(() => import('@/features/visitor-chat/ChatSettingsPage'), 'ChatSettingsPage'),
  },
  // rawasi:end visitor-chat
  // rawasi:feature articles
  // The articles the AI model writes for the site.
  {
    path: 'cms/articles',
    lazy: page(() => import('@/features/articles/ArticlesPage'), 'ArticlesPage'),
  },
  {
    path: 'cms/articles/:id',
    lazy: page(() => import('@/features/articles/ArticlePage'), 'ArticlePage'),
  },
  // rawasi:end articles
  // rawasi:feature assistant
  {
    path: 'assistant',
    lazy: page(() => import('@/features/assistant/AssistantPage'), 'AssistantPage'),
  },
  // rawasi:end assistant
  // rawasi:feature whatsapp
  {
    path: 'whatsapp',
    lazy: page(() => import('@/features/whatsapp/WhatsAppPage'), 'WhatsAppPage'),
  },
  {
    path: 'whatsapp/settings',
    lazy: page(() => import('@/features/whatsapp/WhatsAppSettingsPage'), 'WhatsAppSettingsPage'),
  },
  // rawasi:end whatsapp
  // rawasi:feature connections
  // Claude, ChatGPT, Gemini and other systems that work here from outside.
  ...programs('connections'),
  // rawasi:end connections
  // rawasi:feature accounts
  { path: 'account', lazy: page(() => import('@/features/account/AccountPage'), 'AccountPage') },
  // Everything that is set once: a card for each of its pages.
  {
    path: 'settings',
    lazy: page(() => import('@/features/settings/SettingsPage'), 'SettingsPage'),
  },
  // For the people who run the app.
  // rawasi:feature organizations
  ...records(
    'platform/organizations',
    page(() => import('@/features/platform/OrganizationsPage'), 'OrganizationsPage'),
    page(() => import('@/features/platform/OrganizationPage'), 'PlatformOrganizationPage'),
  ),
  // rawasi:end organizations
  ...records(
    'platform/users',
    page(() => import('@/features/platform/UsersPage'), 'UsersPage'),
    page(() => import('@/features/platform/UserPage'), 'UserPage'),
  ),
  {
    path: 'platform/users/:id/permissions',
    lazy: page(() => import('@/features/platform/UserAccessPage'), 'UserAccessPage'),
  },
  {
    path: 'platform/integrations',
    lazy: page(() => import('@/features/integrations/IntegrationsPage'), 'IntegrationsPage'),
  },
  // rawasi:feature organizations
  { path: 'trash', lazy: page(() => import('@/features/trash/TrashPage'), 'TrashPage') },
  // rawasi:end organizations
  {
    path: 'platform/trash',
    lazy: page(() => import('@/features/trash/TrashPage'), 'PlatformTrashPage'),
  },
  {
    path: 'platform/problems',
    lazy: page(() => import('@/features/problems/ProblemsPage'), 'ProblemsPage'),
  },
  {
    path: 'platform/problems/:id',
    lazy: page(() => import('@/features/problems/ProblemPage'), 'ProblemPage'),
  },
  ...records(
    'platform/roles',
    page(() => import('@/features/platform/StaffRolesPage'), 'StaffRolesPage'),
    page(() => import('@/features/platform/StaffRolesPage'), 'StaffRolePage'),
  ),
  // rawasi:end accounts
  // rawasi:feature connections
  // rawasi:feature organizations
  ...programs('platform/connections'),
  // rawasi:end organizations
  // rawasi:end connections
  // rawasi:feature cms
  // The site's content (the CMS).
  { path: 'cms/pages', lazy: page(() => import('@/features/cms/CmsEntriesPages'), 'CmsPagesPage') },
  { path: 'cms/posts', lazy: page(() => import('@/features/cms/CmsEntriesPages'), 'CmsPostsPage') },
  {
    path: 'cms/posts/new',
    lazy: page(() => import('@/features/cms/CmsEntriesPages'), 'CmsPostEditorPage'),
  },
  {
    path: 'cms/posts/:id',
    lazy: page(() => import('@/features/cms/CmsEntriesPages'), 'CmsPostEditorPage'),
  },
  ...records(
    'cms/categories',
    page(() => import('@/features/cms/categories/CmsCategoriesPage'), 'CmsCategoriesPage'),
    page(() => import('@/features/cms/categories/CmsCategoryPage'), 'CmsCategoryPage'),
  ),
  {
    path: 'cms/media',
    lazy: page(() => import('@/features/cms/media/CmsMediaPage'), 'CmsMediaPage'),
  },
  {
    path: 'cms/media/:id',
    lazy: page(() => import('@/features/cms/media/CmsFilePage'), 'CmsFilePage'),
  },
  {
    path: 'cms/menus',
    lazy: page(() => import('@/features/cms/menus/CmsMenusPage'), 'CmsMenusPage'),
  },
  {
    path: 'cms/seo',
    lazy: page(() => import('@/features/cms/seo/CmsSeoPage'), 'CmsSeoPage'),
  },
  {
    path: 'cms/options',
    lazy: page(() => import('@/features/cms/options/CmsOptionsPage'), 'CmsOptionsPage'),
  },
  {
    path: 'cms/words',
    lazy: page(() => import('@/features/cms/words/CmsWordsPage'), 'CmsWordsPage'),
  },
  {
    path: 'cms/tracking',
    lazy: page(() => import('@/features/cms/tracking/CmsTrackingPage'), 'CmsTrackingPage'),
  },
  {
    path: 'cms/settings',
    lazy: page(() => import('@/features/cms/settings/CmsSettingsPage'), 'CmsSettingsPage'),
  },
  ...records(
    'cms/forms',
    page(() => import('@/features/cms/forms/CmsFormsPage'), 'CmsFormsPage'),
    page(() => import('@/features/cms/forms/CmsFormPage'), 'CmsFormPage'),
  ),
  {
    path: 'cms/messages',
    lazy: page(() => import('@/features/cms/messages/CmsMessagesPage'), 'CmsMessagesPage'),
  },
  {
    path: 'cms/messages/:id',
    lazy: page(() => import('@/features/cms/messages/CmsMessagePage'), 'CmsMessagePage'),
  },
  ...records(
    'cms/redirects',
    page(() => import('@/features/cms/redirects/CmsRedirectsPage'), 'CmsRedirectsPage'),
    page(() => import('@/features/cms/redirects/CmsRedirectPage'), 'CmsRedirectPage'),
  ),
  {
    path: 'cms/missing-paths',
    lazy: page(() => import('@/features/cms/redirects/CmsMissingPathsPage'), 'CmsMissingPathsPage'),
  },
  {
    path: 'cms/shared-sections',
    lazy: page(
      () => import('@/features/cms/shared-sections/CmsSharedSectionsPage'),
      'CmsSharedSectionsPage',
    ),
  },
  // The builders and the identity take the whole screen (the menu as icons).
  {
    path: 'cms/shared-sections/new',
    lazy: page(
      () => import('@/features/cms/shared-sections/CmsSharedSectionPage'),
      'CmsSharedSectionPage',
    ),
    handle: { focus: true },
  },
  {
    path: 'cms/shared-sections/:id',
    lazy: page(
      () => import('@/features/cms/shared-sections/CmsSharedSectionPage'),
      'CmsSharedSectionPage',
    ),
    handle: { focus: true },
  },
  {
    path: 'cms/pages/new',
    handle: { focus: true },
    lazy: page(() => import('@/features/cms/CmsEntriesPages'), 'CmsPageEditorPage'),
  },
  {
    path: 'cms/pages/:id',
    handle: { focus: true },
    lazy: page(() => import('@/features/cms/CmsEntriesPages'), 'CmsPageEditorPage'),
  },
  {
    path: 'cms/calendar',
    lazy: page(() => import('@/features/cms/calendar/CmsCalendarPage'), 'CmsCalendarPage'),
  },
  {
    path: 'cms/look',
    handle: { focus: true },
    lazy: page(() => import('@/features/cms/look/CmsLookPage'), 'CmsLookPage'),
  },
  // rawasi:end cms
  // rawasi:feature marketing
  // What the adverts bring, the campaigns' pages, and the platforms that are told.
  {
    path: 'marketing/report',
    lazy: page(
      () => import('@/features/marketing/report/MarketingReportPage'),
      'MarketingReportPage',
    ),
  },
  {
    path: 'marketing/pages',
    lazy: page(() => import('@/features/marketing/pages/CampaignPagesPage'), 'CampaignPagesPage'),
  },
  {
    path: 'marketing/pages/new',
    lazy: page(() => import('@/features/marketing/pages/NewCampaignPage'), 'NewCampaignPage'),
  },
  {
    path: 'marketing/pages/:id',
    lazy: page(() => import('@/features/marketing/pages/CampaignPage'), 'CampaignPage'),
  },
  ...records(
    'marketing/spends',
    page(() => import('@/features/marketing/spends/SpendsPage'), 'SpendsPage'),
    page(() => import('@/features/marketing/spends/SpendPage'), 'SpendPage'),
  ),
  {
    path: 'marketing/connections',
    lazy: page(() => import('@/features/marketing/connections/ConnectionsPage'), 'ConnectionsPage'),
  },
  {
    path: 'marketing/connections/:id',
    lazy: page(() => import('@/features/marketing/connections/ConnectionPage'), 'ConnectionPage'),
  },
  {
    path: 'marketing/deliveries',
    lazy: page(() => import('@/features/marketing/connections/DeliveriesPage'), 'DeliveriesPage'),
  },
  // rawasi:end marketing
  // rawasi:feature payment-links
  // Amounts asked of customers, and the gateway they are paid through.
  {
    path: 'payment-links/settings',
    lazy: page(() => import('@/features/payment-links/PaymentSettingsPage'), 'PaymentSettingsPage'),
  },
  ...records(
    'payment-links',
    page(() => import('@/features/payment-links/PaymentLinksPage'), 'PaymentLinksPage'),
    page(() => import('@/features/payment-links/PaymentLinkPage'), 'PaymentLinkPage'),
  ),
  // rawasi:end payment-links
  // rawasi:feature webhooks
  // Other systems told of what happens, and what each was told.
  ...records(
    'webhooks',
    page(() => import('@/features/webhooks/WebhooksPage'), 'WebhooksPage'),
    page(() => import('@/features/webhooks/WebhookPage'), 'WebhookPage'),
  ),
  {
    path: 'webhooks/:id/deliveries',
    lazy: page(() => import('@/features/webhooks/DeliveriesPage'), 'DeliveriesPage'),
  },
  // rawasi:end webhooks
  // rawasi:feature approvals
  // Requests that need others to agree, the kinds of them, and who stands in for whom.
  {
    path: 'approvals/delegation',
    lazy: page(() => import('@/features/approvals/DelegationPage'), 'DelegationPage'),
  },
  ...records(
    'approvals/types',
    page(() => import('@/features/approvals/ApprovalTypesPage'), 'ApprovalTypesPage'),
    page(() => import('@/features/approvals/ApprovalTypePage'), 'ApprovalTypePage'),
  ),
  ...records(
    'approvals',
    page(() => import('@/features/approvals/ApprovalsPage'), 'ApprovalsPage'),
    page(() => import('@/features/approvals/ApprovalPage'), 'ApprovalPage'),
  ),
  // rawasi:end approvals
  // rawasi:feature follow-ups
  {
    path: 'follow-ups',
    lazy: page(() => import('@/features/follow-ups/FollowUpsPage'), 'FollowUpsPage'),
  },
  // rawasi:end follow-ups
  // rawasi:routes — `pnpm rawasi make:page` adds each page's route above this line
  { path: '*', lazy: page(() => import('@/features/NotFoundPage'), 'NotFoundPage') },
];

/** Where the app lives: `/`, or a path of the site it is served under (`VITE_BASE`). */
const BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export const router = createBrowserRouter(
  [
    {
      // On a fresh visit, the page stays blank for the moment its chunk takes to arrive.
      HydrateFallback: () => null,
      ErrorBoundary: AppError,
      children: [
        // rawasi:feature accounts
        { path: '/login', lazy: page(() => import('@/features/auth/LoginPage'), 'LoginPage') },
        { path: '/sign-up', lazy: page(() => import('@/features/auth/SignUpPage'), 'SignUpPage') },
        {
          path: '/forgot-password',
          lazy: page(() => import('@/features/auth/ForgotPasswordPage'), 'ForgotPasswordPage'),
        },
        // rawasi:feature organizations
        // An invitation's link: /invite#<token>.
        { path: '/invite', lazy: page(() => import('@/features/auth/InvitePage'), 'InvitePage') },
        // rawasi:end organizations
        // rawasi:end accounts
        // rawasi:feature payment-links
        // A payment link, for whoever has it: no sign-in.
        {
          path: '/pay/:token',
          lazy: page(() => import('@/features/payment-links/PayPage'), 'PayPage'),
        },
        // rawasi:end payment-links
        // The shell and its pages.
        {
          // rawasi:feature accounts
          // Signed in, or off to /login.
          element: <RequireAuth />,
          // rawasi:end accounts
          children: [
            // rawasi:feature connections
            // Where a program sends the person who connects it: their yes or no, alone on the page.
            {
              path: '/connect',
              lazy: page(() => import('@/features/connections/ConsentPage'), 'ConsentPage'),
            },
            // rawasi:end connections
            {
              element: <AppShell />,
              // A page that fails is replaced inside the frame: the menu still leads elsewhere.
              children: [{ ErrorBoundary: PageError, children: pages }],
            },
          ],
        },
      ],
    },
  ],
  { basename: BASENAME },
);
