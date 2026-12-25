import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@starter/api-types';
import { tracking } from '../test/site';
import { answer } from './consent';
import { useMoments, useTell } from './moments';
import { SiteDetails } from './site';

const site = { tracking: { ...tracking, codes: { metaPixel: '123456789012345' } } } as Site;
const page = window as unknown as Record<string, unknown>;

function Frame() {
  useMoments(site.tracking.codes);
  return (
    <SiteDetails value={site}>
      <Link to="/thanks">أرسل</Link>
      <a href="https://wa.me/966551234567" onClick={(e) => e.stopPropagation()}>
        <span>واتساب</span>
      </a>
      <Outlet />
    </SiteDetails>
  );
}
function Thanks() {
  useTell('lead', { id: 'm1', method: 'form' });
  return <p>وصلتنا رسالتك</p>;
}
const open = (at: string) =>
  render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            element: <Frame />,
            children: [
              { path: '/', element: null },
              { path: '/thanks', element: <Thanks /> },
            ],
          },
        ],
        { initialEntries: [at] },
      )}
    />,
  );

describe('what the platforms are told', () => {
  const [fbq, snaptr] = [vi.fn(), vi.fn()];
  beforeEach(() => {
    // As the script in the head does, once it may.
    page.startTags = () => Object.assign(page, { tagsOn: true, fbq, snaptr });
  });
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    document.cookie = 'consent=; path=/; max-age=0';
    for (const key of ['startTags', 'tagsOn', 'fbq', 'snaptr']) delete page[key];
    fbq.mockClear();
    snaptr.mockClear();
  });

  it('is nothing before a yes; then the page they agreed on, once by its number', async () => {
    open('/thanks');
    expect(await screen.findByText('وصلتنا رسالتك')).toBeInTheDocument();
    expect(fbq).not.toHaveBeenCalled();
    act(() => answer('granted'));
    expect(fbq.mock.calls).toEqual([['track', 'Lead', {}, { eventID: 'm1' }]]);
    // The same page opened again: the same number.
    cleanup();
    open('/thanks');
    expect(await screen.findByText('وصلتنا رسالتك')).toBeInTheDocument();
    expect(fbq).toHaveBeenCalledTimes(1);
  });

  it('is told of a press on WhatsApp wherever it is, and of a page opened inside the site', async () => {
    open('/');
    act(() => answer('granted'));
    fireEvent.click(screen.getByText('واتساب'));
    expect(fbq.mock.calls).toEqual([['track', 'Contact', {}]]);
    fireEvent.click(screen.getByText('أرسل'));
    await vi.waitFor(() => expect(snaptr).toHaveBeenCalledWith('track', 'PAGE_VIEW'));
  });
});
