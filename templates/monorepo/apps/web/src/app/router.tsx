import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
// rawasi:feature accounts
import { RequireAuth } from '@/features/auth/RequireAuth';
// rawasi:end accounts
import { AppShell } from '@/layout/AppShell';

/**
 * Each page is its own chunk, fetched the first time it is opened; the router keeps the current
 * page on screen until the next one has arrived. The shell loads with the app. A new page: its
 * route here, its link in `layout/links.ts`, its words in `@starter/strings`.
 */
const page =
  <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  async () => ({ Component: (await load())[name] });

/** The app's pages, inside the shell (with accounts, for the signed-in). */
const pages: RouteObject[] = [
  { index: true, lazy: page(() => import('@/features/home/HomePage'), 'HomePage') },
  // rawasi:feature organizations
  // The organization the person acts in.
  { path: 'members', lazy: page(() => import('@/features/members/MembersPage'), 'MembersPage') },
  { path: 'teams', lazy: page(() => import('@/features/teams/TeamsPage'), 'TeamsPage') },
  { path: 'roles', lazy: page(() => import('@/features/roles/RolesPage'), 'RolesPage') },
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
  // rawasi:feature accounts
  { path: 'account', lazy: page(() => import('@/features/account/AccountPage'), 'AccountPage') },
  // For the people who run the app.
  // rawasi:feature organizations
  {
    path: 'platform/organizations',
    lazy: page(() => import('@/features/platform/OrganizationsPage'), 'OrganizationsPage'),
  },
  // rawasi:end organizations
  {
    path: 'platform/users',
    lazy: page(() => import('@/features/platform/UsersPage'), 'UsersPage'),
  },
  {
    path: 'platform/roles',
    lazy: page(() => import('@/features/platform/StaffRolesPage'), 'StaffRolesPage'),
  },
  // rawasi:end accounts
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
  {
    path: 'cms/categories',
    lazy: page(() => import('@/features/cms/categories/CmsCategoriesPage'), 'CmsCategoriesPage'),
  },
  {
    path: 'cms/media',
    lazy: page(() => import('@/features/cms/media/CmsMediaPage'), 'CmsMediaPage'),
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
    path: 'cms/settings',
    lazy: page(() => import('@/features/cms/settings/CmsSettingsPage'), 'CmsSettingsPage'),
  },
  {
    path: 'cms/messages',
    lazy: page(() => import('@/features/cms/messages/CmsMessagesPage'), 'CmsMessagesPage'),
  },
  {
    path: 'cms/redirects',
    lazy: page(() => import('@/features/cms/redirects/CmsRedirectsPage'), 'CmsRedirectsPage'),
  },
  // The builder and the identity take the whole screen (the menu as icons).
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
    path: 'cms/look',
    handle: { focus: true },
    lazy: page(() => import('@/features/cms/look/CmsLookPage'), 'CmsLookPage'),
  },
  // rawasi:end cms
  // rawasi:routes — `pnpm rawasi make:page` adds each page's route above this line
  { path: '*', lazy: page(() => import('@/features/NotFoundPage'), 'NotFoundPage') },
];

export const router = createBrowserRouter([
  {
    // On a fresh visit, the page stays blank for the moment its chunk takes to arrive.
    HydrateFallback: () => null,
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
      // The shell and its pages.
      {
        // rawasi:feature accounts
        // Signed in, or off to /login.
        element: <RequireAuth />,
        // rawasi:end accounts
        children: [{ element: <AppShell />, children: pages }],
      },
    ],
  },
]);
