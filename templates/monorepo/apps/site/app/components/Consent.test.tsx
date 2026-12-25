import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@starter/api-types';
import { tracking } from '../test/site';
import { ConsentBar, ConsentLink } from './Consent';

const codes = { metaPixel: '123456789012345' };
const page = window as unknown as { startTags?: unknown; tagsOn?: boolean };
function show(
  { consent, ...more }: { consent?: Partial<Site['tracking']['consent']>; codes?: object } = {},
  at = '/',
) {
  const mine = { codes, ...more, consent: { ...tracking.consent, ...consent } };
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <ConsentBar tracking={mine} locale="ar" />
            <ConsentLink tracking={mine} locale="ar" />
          </>
        ),
      },
    ],
    { initialEntries: [at] },
  );
  render(<RouterProvider router={router} />);
}
const bar = () => screen.queryByRole('region', { name: 'الخصوصية وأدوات القياس' });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('what the visitor is asked', () => {
  beforeEach(() => {
    document.cookie = 'consent=; path=/; max-age=0';
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    delete page.startTags;
    delete page.tagsOn;
  });

  it('is asked once, starts the tags at a yes, and comes back from the footer', () => {
    const start = vi.fn();
    page.startTags = start;
    show({ consent: { link: '/privacy' } });
    expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    // The button that opens a chat stands above it on a phone.
    expect(document.documentElement.style.getPropertyValue('--consent-bar')).toBe('0px');
    press('لا أوافق');
    expect(document.cookie).toContain('consent=denied');
    expect(start).not.toHaveBeenCalled();
    expect(bar()).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--consent-bar')).toBe('');
    press('إعدادات الخصوصية');
    expect(bar()).toHaveFocus();
    press('أوافق');
    expect(document.cookie).toContain('consent=granted');
    expect(start).toHaveBeenCalledWith(true);
    expect(bar()).toBeNull();
  });

  it('only tells where a notice is enough, in the staff’s words', () => {
    show({ consent: { mode: 'notice', text: 'نقيس زياراتك' } });
    expect(bar()).toHaveTextContent('نقيس زياراتك');
    press('حسنًا');
    expect(document.cookie).toContain('consent=granted');
  });

  it('says nothing where nobody is asked, nothing measures, or only the staff look', () => {
    show({ consent: { mode: 'off' } });
    show({ codes: {} });
    show({}, '/en/preview');
    expect(bar()).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
