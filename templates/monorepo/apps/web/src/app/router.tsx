import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { AppShell } from '@/layout/AppShell';

/**
 * Each page is its own chunk, fetched the first time it is opened; the router keeps the current
 * page on screen until the next one has arrived. The shell loads with the app. A new page: its
 * route here, its link in `layout/Sidebar.tsx`, its words in `@starter/strings`.
 */
const page =
  <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  async () => ({ Component: (await load())[name] });

/** The signed-in pages, inside the shell. */
const pages: RouteObject[] = [
  { index: true, lazy: page(() => import('@/features/home/HomePage'), 'HomePage') },
  { path: 'users', lazy: page(() => import('@/features/users/UsersPage'), 'UsersPage') },
  { path: 'roles', lazy: page(() => import('@/features/roles/RolesPage'), 'RolesPage') },
  { path: 'account', lazy: page(() => import('@/features/account/AccountPage'), 'AccountPage') },
  {
    path: 'subscription',
    lazy: page(() => import('@/features/subscription/SubscriptionPage'), 'SubscriptionPage'),
  },
  // rawasi:routes — `pnpm rawasi make:page` adds each page's route above this line
  { path: '*', lazy: page(() => import('@/features/NotFoundPage'), 'NotFoundPage') },
];

export const router = createBrowserRouter([
  {
    // On a fresh visit, the page stays blank for the moment its chunk takes to arrive.
    HydrateFallback: () => null,
    children: [
      { path: '/login', lazy: page(() => import('@/features/auth/LoginPage'), 'LoginPage') },
      {
        path: '/forgot-password',
        lazy: page(() => import('@/features/auth/ForgotPasswordPage'), 'ForgotPasswordPage'),
      },
      // An invitation's link: /invite#<token>.
      { path: '/invite', lazy: page(() => import('@/features/auth/InvitePage'), 'InvitePage') },
      {
        element: (
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        ),
        children: pages,
      },
    ],
  },
]);
