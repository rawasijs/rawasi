import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@starter/api-types';
import { RequireAuth } from './RequireAuth';

const KEY = 'app.refresh';
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const signedIn = {
  accessToken: 'a',
  refreshToken: 'refresh-2',
  user: { id: 'u1', name: 'سارة', permissions: [], isAdmin: true, organizations: [] },
} as unknown as Session;

const open = () =>
  render(
    <RouterProvider
      router={createMemoryRouter([
        { element: <RequireAuth />, children: [{ path: '/', element: <p>الصفحة</p> }] },
        { path: '/login', element: <p>الدخول</p> },
      ])}
    />,
  );

describe('RequireAuth', () => {
  beforeEach(() => {
    localStorage.setItem(KEY, 'refresh-1');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('keeps the session while the API cannot say, and opens on a retry', async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        answer(429, { statusCode: 429, errors: [{ code: 'TOO_MANY_REQUESTS', message: 'x' }] }),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    open();
    const retry = await screen.findByRole('button', { name: 'أعد المحاولة' });
    expect(localStorage.getItem(KEY)).toBe('refresh-1');
    expect(screen.queryByText('الدخول')).not.toBeInTheDocument();

    fetch.mockResolvedValue(answer(200, signedIn));
    await userEvent.click(retry);
    expect(await screen.findByText('الصفحة')).toBeInTheDocument();
    expect(localStorage.getItem(KEY)).toBe('refresh-2');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
