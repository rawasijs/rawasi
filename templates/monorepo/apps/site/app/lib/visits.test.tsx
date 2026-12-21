import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRobot, useVisits } from './visits';

function Site() {
  useVisits();
  return (
    <>
      <Link to="/blog">المدونة</Link>
      <Link to="/en/preview?token=x">معاينة</Link>
      <Outlet />
    </>
  );
}

describe('useVisits', () => {
  const beacon = vi.fn<(url: string, body: URLSearchParams) => boolean>(() => true);
  beforeEach(() => {
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator) as object, { sendBeacon: beacon }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    sessionStorage.clear();
    beacon.mockClear();
  });

  it('tells of each page once, the first of the tab as a new visit, and never of a preview', async () => {
    const router = createMemoryRouter([
      { element: <Site />, children: [{ path: '*', element: null }] },
    ]);
    render(<RouterProvider router={router} />);
    fireEvent.click(await screen.findByText('المدونة'));
    await vi.waitFor(() => expect(beacon).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByText('معاينة'));
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/en/preview'));
    expect(beacon.mock.calls.map(([url, body]) => [url, body.get('new')])).toEqual([
      ['/visit', '1'],
      ['/visit', '0'],
    ]);
  });
});

describe('isRobot', () => {
  it('knows crawlers and link previews from people', () => {
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
    expect(isRobot(iphone)).toBe(false);
    for (const robot of ['Googlebot/2.1', 'WhatsApp/2.24', 'facebookexternalhit/1.1', '', null])
      expect(isRobot(robot)).toBe(true);
  });
});
