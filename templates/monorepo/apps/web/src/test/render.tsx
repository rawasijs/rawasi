import type { ReactElement } from 'react';
import { PermissionsProvider } from '@rawasi/react-hooks';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppQueryClient } from '@/app/queryClient';
import { ToastProvider } from '@/components/Toast';

/**
 * Renders a screen with what the app gives it: queries (no retries), a router, toasts, and the
 * signed-in person's permissions (all of them unless `permissions` says otherwise).
 */
export function renderScreen(
  ui: ReactElement,
  {
    path = '/',
    at = [path].flat()[0]!,
    permissions,
  }: {
    /** The screen's address; several where each shows it (`/teams/new` and `/teams/:id`). */
    path?: string | string[];
    /** Where the screen is opened: an address, or one with what the screen before handed over. */
    at?: string | { pathname: string; state?: unknown };
    permissions?: string[];
  } = {},
) {
  const client = new AppQueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // Anywhere else the screen sends the person (after a sign-in, a reset) is a blank page here.
  const router = createMemoryRouter(
    [...[path].flat().map((p) => ({ path: p, element: ui })), { path: '*', element: null }],
    { initialEntries: [at] },
  );
  return render(
    <QueryClientProvider client={client}>
      <PermissionsProvider permissions={permissions ?? []} isAdmin={!permissions}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </PermissionsProvider>
    </QueryClientProvider>,
  );
}
