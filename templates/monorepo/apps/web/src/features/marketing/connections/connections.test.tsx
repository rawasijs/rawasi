import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketingConnection, MarketingDelivery } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ownProblem } from './connection';
import { ConnectionPage } from './ConnectionPage';
import { ConnectionsPage } from './ConnectionsPage';
import { DeliveriesPage } from './DeliveriesPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    marketing: {
      connections: { list: vi.fn(), save: vi.fn(), test: vi.fn(), retry: vi.fn() },
      deliveries: vi.fn(),
    },
  },
}));

const connection = (over: Partial<MarketingConnection> = {}): MarketingConnection => ({
  ...{ provider: 'meta', enabled: true, code: '123456789012345', hasSecret: true, ready: true },
  ...{ testCode: null, needsTestCode: true, url: null, events: ['lead', 'purchase'] },
  ...{ sent: 40, failed: 0, lastSentAt: '2026-12-15T09:00:00Z' },
  ...over,
});
const fresh = { enabled: false, hasSecret: false, ready: false, sent: 0, lastSentAt: null };
const delivery = (over: Partial<MarketingDelivery> = {}): MarketingDelivery => ({
  ...{ id: 'd1', provider: 'meta', status: 'failed', attempts: 5, sentAt: null },
  ...{ error: '(#190) Invalid OAuth 2.0 Access Token', event: 'lead' },
  ...{ entityType: 'cms-messages', entityId: 'msg1', reference: null, value: null },
  happenedAt: '2026-12-15T09:00:00Z',
  ...over,
});

const open = (provider = 'meta', permissions?: string[]) =>
  renderScreen(<ConnectionPage />, {
    ...{ path: '/marketing/connections/:id', at: `/marketing/connections/${provider}` },
    permissions,
  });
const TOKEN = 'رمز الوصول (Access token)';

describe('the ad platforms the app tells', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    const { connections } = api.marketing;
    for (const f of Object.values(connections)) vi.mocked(f).mockReset();
    vi.mocked(connections.list).mockResolvedValue([connection()]);
    vi.mocked(connections.save).mockResolvedValue(connection());
  });

  it('are listed with how each stands, and what did not arrive', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.connections.list).mockResolvedValue([
      connection({ failed: 3 }),
      connection({ provider: 'tiktok', enabled: false }),
      connection({ ...fresh, provider: 'snapchat', hasSecret: true }),
      connection({ ...fresh, provider: 'webhook' }),
    ]);
    renderScreen(<ConnectionsPage />);
    const card = (name: RegExp) => within(screen.getByRole('link', { name }));
    expect(await screen.findByRole('link', { name: /^Meta/ })).toHaveAttribute(
      'href',
      '/marketing/connections/meta',
    );
    expect(card(/^Meta/).getByText('يعمل')).toBeInTheDocument();
    expect(card(/^Meta/).getByText('تعذّر 3')).toHaveClass('text-danger');
    expect(card(/^TikTok/).getByText('متوقف')).toBeInTheDocument();
    expect(card(/^Snapchat/).getByText('ينقصه إعداد')).toBeInTheDocument();
    expect(card(/Webhook/).getByText('لم يُربط بعد')).toBeInTheDocument();
  });

  it('keep their token to themselves: a new one is sent, the kept one never shown', async () => {
    const { api } = await import('@/api/client');
    open();
    expect(await screen.findByLabelText(TOKEN)).toHaveValue('');
    expect(screen.getByText(/^محفوظ ومشفّر/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/رمز الاختبار/), 'TEST77');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.marketing.connections.save).toHaveBeenLastCalledWith('meta', {
        ...{ enabled: true, testCode: 'TEST77' },
      }),
    );
    expect(await screen.findByText('حُفظ ربط Meta.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(TOKEN), ' EAAB-new ');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.marketing.connections.save).toHaveBeenLastCalledWith(
        'meta',
        expect.objectContaining({ secret: 'EAAB-new' }),
      ),
    );
  });

  it('are tried once they are saved, and what the platform answered is said', async () => {
    const { api } = await import('@/api/client');
    const { connections } = api.marketing;
    vi.mocked(connections.list).mockResolvedValue([connection({ testCode: 'TEST77' })]);
    vi.mocked(connections.test).mockResolvedValueOnce({ ok: false, problem: 'timeout' });
    open();
    const go = await screen.findByRole('button', { name: 'أرسل تجربة' });
    await userEvent.click(go);
    expect(
      await screen.findByText('رفضت Meta حدث التجربة: لم تُجب المنصة في الوقت.'),
    ).toBeInTheDocument();
    vi.mocked(connections.test).mockResolvedValueOnce({ ok: true, problem: null });
    await userEvent.click(go);
    expect(await screen.findByText('الربط يعمل: قبلت Meta حدث التجربة.')).toBeInTheDocument();
    // What is typed and not saved is not what would be tried.
    await userEvent.type(screen.getByLabelText(TOKEN), 'x');
    expect(go).toBeDisabled();
    expect(screen.getByText('أكمل الربط واحفظه، ثم جرّبه.')).toBeInTheDocument();
  });

  it('ask for the site’s code first, where it is written', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.connections.list).mockResolvedValue([
      connection({ ...fresh, code: null }),
    ]);
    open();
    expect(await screen.findByText(/^اكتب معرّف Meta أولًا في/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'القياس والخصوصية' })).toHaveAttribute(
      'href',
      '/cms/tracking',
    );
    expect(screen.queryByRole('button', { name: 'احذف الرمز' })).not.toBeInTheDocument();
    expect(screen.getByText('لم يُرسل شيء بعد.')).toBeInTheDocument();
  });

  it('forget their token once that is agreed to, and are told nothing more', async () => {
    const { api } = await import('@/api/client');
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'احذف الرمز' }));
    expect(api.marketing.connections.save).not.toHaveBeenCalled();
    vi.mocked(api.marketing.connections.list).mockResolvedValue([connection(fresh)]);
    await userEvent.click(screen.getByRole('button', { name: 'نعم، احذف الرمز' }));
    expect(await screen.findByText('حُذف الرمز، وتوقف الربط.')).toBeInTheDocument();
    expect(api.marketing.connections.save).toHaveBeenCalledWith('meta', {
      ...{ enabled: false, secret: null },
    });
    // The form begins again on what is left.
    expect(await screen.findByText('لم يُربط بعد')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /^أبلِغ Meta بالنتائج/ })).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });

  it('are sent again what did not arrive', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.connections.list).mockResolvedValue([connection({ failed: 2 })]);
    vi.mocked(api.marketing.connections.retry).mockResolvedValue({ count: 2 });
    open();
    expect(await screen.findByRole('link', { name: 'شاهد ما تعذّر وسببه' })).toHaveAttribute(
      'href',
      '/marketing/deliveries?provider=meta&status=failed',
    );
    await userEvent.click(screen.getByRole('button', { name: 'أعد إرسال ما تعذّر' }));
    expect(await screen.findByText(/^يُعاد الإرسال الآن/)).toBeInTheDocument();
    expect(api.marketing.connections.retry).toHaveBeenCalledWith('meta');
  });

  it('are only looked at by someone who may not change them', async () => {
    open('meta', ['marketing-connections:view']);
    expect(await screen.findByLabelText(TOKEN)).toBeDisabled();
    for (const name of ['أرسل تجربة', 'احفظ'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.getByText('وصل')).toBeInTheDocument();
  });

  it('are the ones there are: another in the address is no page', async () => {
    const { api } = await import('@/api/client');
    open('myspace');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('الصفحة غير موجودة');
    expect(api.marketing.connections.list).not.toHaveBeenCalled();
  });
});

describe('what each platform was told', () => {
  it('is listed with why it did not arrive, and the message it tells of', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.deliveries).mockResolvedValue({
      data: [
        delivery(),
        delivery({
          ...{ id: 'd2', provider: 'ga4', event: 'purchase', status: 'sent', error: null },
          ...{ entityType: 'payments', reference: 'PAY-9', value: 45_050 },
        }),
        delivery({ id: 'd3', provider: 'webhook', error: 'url_not_allowed' }),
      ],
      meta: { total: 3, page: 1, limit: 20, totalPages: 1 },
    });
    renderScreen(<DeliveriesPage />, { at: '/?provider=meta&status=failed' });
    const row = async (name: string) =>
      within((await screen.findByRole('rowheader', { name })).closest('tr')!);
    const meta = await row('Meta');
    expect(meta.getByRole('link', { name: 'طلب' })).toHaveAttribute('href', '/cms/messages/msg1');
    expect(meta.getByText('(#190) Invalid OAuth 2.0 Access Token')).toBeInTheDocument();
    expect(meta.getByText('المحاولات: 5')).toBeInTheDocument();
    const paid = await row('Google Analytics 4');
    expect(paid.getByText('PAY-9')).toBeInTheDocument();
    expect(paid.getByText(/450\.50 ر\.س/)).toBeInTheDocument();
    expect(paid.queryByText(/^المحاولات/)).not.toBeInTheDocument();
    expect(
      (await row('رابط خارجي (Webhook)')).getByText('الرابط داخل الشبكة، ولا يُسمح بالإرسال إليه.'),
    ).toBeInTheDocument();
    expect(api.marketing.deliveries).toHaveBeenCalledWith({
      ...{ page: 1, limit: 20, provider: 'meta', status: 'failed' },
    });
  });

  it('is said in our words where the reason is ours', () => {
    expect(ownProblem('timeout')).toBe('timeout');
    expect(ownProblem('no_answer: ECONNREFUSED')).toBe('no_answer');
    expect(ownProblem('Invalid token: timeout')).toBeUndefined();
    expect(ownProblem(null)).toBeUndefined();
  });
});
