import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@starter/api-types';
import type * as Client from '@/api/client';
import { session } from '@/api/client';
import { renderScreen } from '@/test/render';
import { ConsentPage } from './ConsentPage';
import { INFO } from './fixtures';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    connections: { info: vi.fn(), request: vi.fn(), allow: vi.fn() },
    // rawasi:feature organizations
    platformConnections: { info: vi.fn(), request: vi.fn(), allow: vi.fn() },
    // rawasi:end organizations
  },
}));

const BACK = 'https://claude.ai/api/mcp/auth_callback';
const address = (over: Record<string, string> = {}) =>
  `/connect?${new URLSearchParams({
    response_type: 'code',
    client_id: 'client-1',
    redirect_uri: BACK,
    code_challenge: 'challenge',
    code_challenge_method: 'S256',
    state: 'st',
    ...over,
  }).toString()}`;
const MAY = ['connections:create'];
const signIn = (_permissions: string[] = MAY) =>
  session.start({
    accessToken: 'a',
    refreshToken: 'r',
    user: {
      id: 'u1',
      name: 'سارة',
      permissions: [],
      isAdmin: false,
      // rawasi:feature organizations
      organizations: [
        { id: 'o1', name: 'أكمي', isActive: true, permissions: _permissions },
        { id: 'o2', name: 'فرع جدة', isActive: true, permissions: _permissions },
        { id: 'o3', name: 'بلا صلاحية', isActive: true, permissions: [] },
      ],
      // rawasi:end organizations
    },
  } as unknown as Session);
const open = (at = address(), permissions = MAY) =>
  renderScreen(<ConsentPage />, { path: '/connect', at, permissions });
const client = async () => vi.mocked((await import('@/api/client')).api.connections);

describe('ConsentPage', () => {
  const assign = vi.fn();
  beforeEach(async () => {
    vi.stubGlobal('location', { ...window.location, assign });
    assign.mockClear();
    signIn();
    const api = await client();
    for (const fn of Object.values(api)) fn.mockReset();
    api.info.mockResolvedValue(INFO);
    api.request.mockResolvedValue({
      name: 'Claude',
      returnsTo: 'claude.ai',
      refuseUrl: `${BACK}?error=access_denied&state=st`,
    });
    api.allow.mockResolvedValue({ redirectTo: `${BACK}?code=c&state=st` });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    session.end();
    localStorage.clear();
  });

  it('says who asks and where the answer goes, then sends back what was allowed', async () => {
    open();
    expect(
      await screen.findByRole('heading', { name: 'تسمح لـ Claude بالعمل باسمك؟' }),
    ).toBeInTheDocument();
    expect(screen.getByText('claude.ai')).toBeInTheDocument();
    // Reading is all that is chosen until the person says more.
    expect(await screen.findByRole('radio', { name: /قراءة فقط/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /قراءة وكتابة/ }));
    await userEvent.click(screen.getByRole('button', { name: 'أسمح له' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(`${BACK}?code=c&state=st`));
    expect((await client()).allow).toHaveBeenCalledWith({
      clientId: 'client-1',
      redirectUri: BACK,
      state: 'st',
      codeChallenge: 'challenge',
      codeChallengeMethod: 'S256',
      permissions: ['teams:create', 'teams:update', 'teams:view'],
    });
  });

  it('refusing goes back with nothing', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'لا أسمح' }));
    expect(assign).toHaveBeenCalledWith(`${BACK}?error=access_denied&state=st`);
    expect((await client()).allow).not.toHaveBeenCalled();
  });

  it('asks nothing for a request that is not whole, a person who may not, or inside a frame', async () => {
    open(address({ code_challenge_method: 'plain' }));
    expect(await screen.findByText(/طلب الربط غير مكتمل/)).toBeInTheDocument();
    signIn([]);
    open(address(), []);
    expect(await screen.findByText(/حسابك لا يسمح بربط البرامج/)).toBeInTheDocument();
    vi.stubGlobal('top', {});
    open();
    expect(await screen.findByText(/لا يُسمح بالربط من داخل صفحة أخرى/)).toBeInTheDocument();
    expect((await client()).request).not.toHaveBeenCalled();
  });
  // rawasi:feature organizations

  it('works in the organization the person picks, of those where they may', async () => {
    open();
    const where = await screen.findByLabelText('أين يعمل؟');
    expect([...where.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'أكمي',
      'فرع جدة',
    ]);
    await userEvent.selectOptions(where, 'فرع جدة');
    expect(session.get().organizationId).toBe('o2');
    await waitFor(async () => expect((await client()).info).toHaveBeenCalledTimes(2));
  });
  // rawasi:end organizations
});
