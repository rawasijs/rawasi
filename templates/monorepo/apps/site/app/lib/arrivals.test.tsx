import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countArrival, useArrivals } from './arrivals';
import { answer } from './consent';

const PAGE = '018f0c6e-0000-7000-8000-000000000001';

function Site({ counted }: { counted?: boolean }) {
  useArrivals('ask', counted);
  return (
    <>
      <Link to="/winter?color=red">أحمر</Link>
      <Link to="/blog">المدونة</Link>
      <a href="https://wa.me/966551234567?text=x" onClick={(e) => e.preventDefault()}>
        واتساب
      </a>
      <Outlet />
    </>
  );
}

describe('what brings visitors', () => {
  const beacon = vi.fn<(url: string, body: URLSearchParams) => boolean>(() => true);
  /** What was said, each with where it came from read. */
  const said = () =>
    beacon.mock.calls.map(([url, body]) => {
      const { source, ...rest } = Object.fromEntries(body);
      return [url, rest, JSON.parse(source!)] as const;
    });
  const open = (at: string, counted?: boolean) =>
    render(
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              element: <Site counted={counted} />,
              children: [
                { path: '/', loader: () => ({ home: { page: { id: PAGE } } }), element: null },
                { path: '/winter', loader: () => ({ page: { id: PAGE } }), element: null },
                { path: '*', element: null },
              ],
            },
          ],
          { initialEntries: [at] },
        )}
      />,
    );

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
    localStorage.clear();
    document.cookie = 'consent=; path=/; max-age=0';
    beacon.mockClear();
  });

  it('is told where the visit began, and each page of the CMS once', async () => {
    const source = { utmSource: 'snapchat', utmCampaign: 'winter', landingPath: '/winter' };
    open('/winter?utm_source=snapchat&utm_campaign=winter');
    await vi.waitFor(() => expect(beacon).toHaveBeenCalledTimes(1));
    expect(said()).toEqual([['/arrival', { new: '1', page: PAGE }, source]]);

    fireEvent.click(screen.getByText('أحمر'));
    fireEvent.click(screen.getByText('المدونة'));
    fireEvent.click(await screen.findByText('واتساب'));
    fireEvent.click(screen.getByText('واتساب'));
    // The page was counted; the blog is no page of the CMS; the press is, once.
    await vi.waitFor(() => expect(beacon).toHaveBeenCalledTimes(2));
    expect(said()[1]).toMatchObject(['/arrival', { contact: '1' }, source]);
  });

  it('counts the home page as the page it shows', async () => {
    open('/');
    await vi.waitFor(() => expect(beacon).toHaveBeenCalledTimes(1));
    expect(said()).toEqual([['/arrival', { new: '1', page: PAGE }, { landingPath: '/' }]]);
  });

  it('is nothing on a page of the staff’s, nor under the sign of a closed site', async () => {
    open('/en/preview?utm_source=x');
    fireEvent.click(await screen.findByText('واتساب'));
    cleanup();
    open('/winter?utm_source=x', false);
    fireEvent.click(await screen.findByText('واتساب'));
    expect(beacon).not.toHaveBeenCalled();
    expect(sessionStorage).toHaveLength(0);
  });

  it('is kept for their next visits only once they agree', async () => {
    open('/winter?utm_source=x');
    await vi.waitFor(() => expect(beacon).toHaveBeenCalled());
    expect(localStorage).toHaveLength(0);
    Object.assign(window, { startTags: () => Object.assign(window, { tagsOn: true }) });
    act(() => answer('granted'));
    expect(localStorage).toHaveLength(1);
    cleanup();
    sessionStorage.clear();
    beacon.mockClear();
    open('/blog');
    await vi.waitFor(() => expect(beacon).toHaveBeenCalledTimes(1));
    expect(said()[0]![2]).toMatchObject({ utmSource: 'x', landingPath: '/winter' });
    for (const key of ['startTags', 'tagsOn']) Reflect.deleteProperty(window, key);
  });
});

describe('countArrival', () => {
  const api = {
    visited: vi.fn(() => Promise.resolve()),
    contacted: vi.fn(() => Promise.resolve()),
  };
  const form = (fields: Record<string, string>) => {
    const said = new FormData();
    for (const [name, value] of Object.entries(fields)) said.append(name, value);
    return said;
  };
  beforeEach(() => vi.clearAllMocks());

  it('counts a visit by the advert, never by the click’s own id', async () => {
    const source = '{"utmSource":"x","gclid":"click-1","landingPath":"/winter","more":1}';
    await countArrival(api, form({ new: '1', page: PAGE, source }));
    expect(api.visited).toHaveBeenCalledWith({
      ...{ isNew: true, isNewToPage: true, pageId: PAGE },
      source: { utmSource: 'x', click: 'gclid' },
    });
    await countArrival(api, form({ new: '1', page: 'home' }));
    expect(api.visited).toHaveBeenLastCalledWith({
      ...{ isNew: true, isNewToPage: false, pageId: undefined, source: {} },
    });
  });

  it('counts who pressed WhatsApp on a page', async () => {
    await countArrival(api, form({ contact: '1', page: PAGE, source: '{"utmSource":"x"}' }));
    expect(api.contacted).toHaveBeenCalledWith({ pageId: PAGE, source: { utmSource: 'x' } });
    expect(api.visited).not.toHaveBeenCalled();
  });
});
