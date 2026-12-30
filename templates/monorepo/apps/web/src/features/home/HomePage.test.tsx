import { screen } from '@testing-library/react';
// rawasi:feature cms|follow-ups
import { within } from '@testing-library/react';
// rawasi:end cms|follow-ups
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// rawasi:feature marketing
import type { MarketingConnection } from '@starter/api-types';
// rawasi:end marketing
// rawasi:feature accounts
import type { Me } from '@starter/api-types';
import { session } from '@/api/client';
// rawasi:end accounts
// rawasi:feature cms|follow-ups
import { api } from '@/api/client';
// rawasi:end cms|follow-ups
import { renderScreen } from '@/test/render';
import { HomePage } from './HomePage';
// rawasi:feature accounts

const signIn = (twoFactor: boolean) =>
  session.start({
    accessToken: 'a',
    refreshToken: 'r',
    expiresIn: 900,
    refreshExpiresAt: '',
    user: {
      id: 'u1',
      name: 'سارة',
      permissions: [],
      isAdmin: true,
      twoFactor,
      organizations: [],
    } as unknown as Me,
  });
// rawasi:end accounts

describe('HomePage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
  });
  afterEach(() => {
    // rawasi:feature accounts
    session.end();
    // rawasi:end accounts
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  // rawasi:feature accounts

  it('greets the person with what waits for them, and where to deal with it', () => {
    signIn(false);
    renderScreen(<HomePage />, { permissions: ['nothing:else'] });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'أهلًا، سارة، شيء واحد ينتظرك',
    );
    expect(screen.getByRole('link', { name: /^فعّله/ })).toHaveAttribute('href', '/account');
  });

  it('says so when nothing waits', () => {
    signIn(true);
    renderScreen(<HomePage />, { permissions: ['nothing:else'] });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^أهلًا، سارة$/);
    expect(screen.getByText('كل شيء تمام، لا شيء ينتظرك.')).toBeInTheDocument();
  });
  // rawasi:end accounts
  // rawasi:feature follow-ups

  it('says whom this person goes back to today, and leads to each', async () => {
    signIn(true);
    const counts = vi
      .spyOn(api.followUps, 'counts')
      .mockResolvedValue({ now: 2, late: 1, coming: 0, unplanned: 0 });
    vi.spyOn(api.followUps, 'list').mockResolvedValue({
      data: [
        {
          ...{ entityType: 'cms-messages', entityId: 'm1', page: '/cms/messages/m1' },
          ...{ assignee: null, dueOn: '2026-01-04', isLate: true, doneAt: null, openedAt: null },
          subject: { name: 'سارة', about: 'سؤال عن الأسعار', phone: null, email: null },
        },
      ],
      meta: { total: 1, page: 1, limit: 5, totalPages: 1 },
    });
    renderScreen(<HomePage />, { permissions: ['follow-ups:view'] });
    const waiting = within(screen.getByRole('region', { name: 'ينتظرك' }));
    expect(await waiting.findByText('متابعتان لك حان يومهما')).toBeInTheDocument();
    expect(waiting.getByRole('link', { name: /^ابدأ بها/ })).toHaveAttribute(
      'href',
      '/follow-ups?assignee=me',
    );
    expect(counts).toHaveBeenCalledWith({ assignee: 'me' });
    const mine = within(screen.getByRole('region', { name: 'متابعاتي' }));
    expect(await mine.findByRole('link', { name: /سارة/ })).toHaveAttribute(
      'href',
      '/cms/messages/m1',
    );
  });
  // rawasi:end follow-ups
  // rawasi:feature cms

  it('shows the site’s visits against the period before, for another period too', async () => {
    const days = [1, 2, 3].map((n) => ({ day: `2026-12-1${n}`, visits: n * 10, views: n * 20 }));
    const visits = vi
      .spyOn(api.cms, 'visits')
      .mockResolvedValue({ days, visits: 60, views: 120, previousVisits: 40 });
    renderScreen(<HomePage />, { permissions: ['cms-pages:view'] });
    const card = within(screen.getByRole('region', { name: 'زيارات الموقع' }));
    expect(await card.findByText('أعلى بـ 50% من الفترة التي قبلها')).toBeInTheDocument();
    expect(card.getByRole('img', { name: '60 زيارة في آخر 30 يومًا' })).toBeInTheDocument();
    await userEvent.click(card.getByRole('button', { name: '7 أيام' }));
    expect(visits).toHaveBeenLastCalledWith({ days: 7 });
  });
  // rawasi:end cms
  // rawasi:feature marketing

  it('says when an ad platform refuses what it is told, and leads to it', async () => {
    const platform = (provider: string, failed: number, enabled = true) => ({
      ...{ provider, failed, enabled, code: '1', hasSecret: true, testCode: null },
      ...{ needsTestCode: false, url: null, ready: true, events: [], sent: 5, lastSentAt: null },
    });
    vi.spyOn(api.marketing.connections, 'list').mockResolvedValue([
      platform('meta', 0),
      platform('tiktok', 3),
      // Turned off: nobody waits for it.
      platform('snapchat', 2, false),
    ] as MarketingConnection[]);
    renderScreen(<HomePage />, { permissions: ['marketing-connections:view'] });
    const waiting = within(await screen.findByRole('region', { name: 'ينتظرك' }));
    expect(await waiting.findByRole('link', { name: /^راجع الربط/ })).toHaveAttribute(
      'href',
      '/marketing/connections/tiktok',
    );
  });
  // rawasi:end marketing

  it('hides a card someone does without, remembers it, and puts everything back', async () => {
    const { unmount } = renderScreen(<HomePage />);
    const card = () => screen.queryByRole('region', { name: 'ينتظرك' });
    expect(card()).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'رتّب الصفحة' }));
    await userEvent.click(screen.getByRole('switch', { name: 'ينتظرك' }));
    expect(card()).not.toBeInTheDocument();
    unmount();
    renderScreen(<HomePage />);
    expect(card()).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'رتّب الصفحة' }));
    await userEvent.click(screen.getByRole('button', { name: 'أعد الترتيب الأصلي' }));
    expect(card()).toBeInTheDocument();
  });
});
