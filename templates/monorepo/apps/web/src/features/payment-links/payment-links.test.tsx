import type {
  PayPage as Asked,
  PaymentGatewaySettings,
  PaymentLinkDetail,
} from '@starter/api-types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { PaymentCard } from './PaymentCard';
import { PaymentLinkPage } from './PaymentLinkPage';
import { PaymentLinksPage } from './PaymentLinksPage';
import { PaymentSettingsPage } from './PaymentSettingsPage';
import { PayPage } from './PayPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    paymentLinks: {
      ...{ list: vi.fn(), summary: vi.fn(), get: vi.fn(), create: vi.fn(), forRecord: vi.fn() },
      ...{ send: vi.fn(), check: vi.fn(), markPaid: vi.fn(), cancel: vi.fn(), refund: vi.fn() },
      ...{ sendRefund: vi.fn(), settleRefund: vi.fn(), settings: vi.fn(), saveSettings: vi.fn() },
      ...{ testSettings: vi.fn(), turnOff: vi.fn() },
      pay: { view: vi.fn(), checkout: vi.fn(), confirm: vi.fn() },
    },
  },
}));

const link: PaymentLinkDetail = {
  ...{ id: 'l1', reference: 'PL-7K2M9QX', url: 'https://app.test/pay/abc' },
  ...{ payerName: 'سارة', payerPhone: '+966551234567', payerEmail: null },
  ...{ description: 'دفعة أولى', amount: 150_000, refundedAmount: 0, refundable: 0 },
  ...{ status: 'pending', payBy: null, expired: false, paidAt: null, paidVia: null },
  ...{ createdAt: '2026-12-30T09:00:00.000Z', paidNote: null, provider: null },
  ...{ providerPaymentId: null, refunds: [], extra: [], record: null },
  createdBy: { id: 'u1', name: 'ماجد' },
};
const paid: PaymentLinkDetail = {
  ...link,
  ...{ status: 'paid', paidVia: 'gateway', provider: 'tap', providerPaymentId: 'chg_1' },
  ...{ paidAt: '2026-12-30T10:00:00.000Z', refundable: 150_000 },
};
const asked: Asked = {
  ...{ reference: 'PL-7K2M9QX', seller: 'شركة الأفق', payerName: 'سارة', online: true },
  ...{ description: 'دفعة أولى', amount: 150_000, refundedAmount: 0, status: 'pending' },
  ...{ payBy: null, expired: false, paidAt: null, ways: [{ way: 'online', needs: [] }] },
};
const mocked = async () =>
  vi.mocked((await import('@/api/client')).api.paymentLinks, { deep: true });
beforeEach(() => {
  vi.clearAllMocks();
});

describe('payment links', () => {
  const PATHS = ['/payment-links/new', '/payment-links/:id'];
  const open = (permissions?: string[]) =>
    renderScreen(<PaymentLinkPage />, { path: PATHS, at: '/payment-links/l1', permissions });

  it('lists what was asked, and says when nobody can pay yet', async () => {
    const api = await mocked();
    api.list.mockResolvedValue({
      data: [link],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    api.summary.mockResolvedValue({
      ...{ pending: { count: 1, amount: 150_000 }, paid: { count: 0, amount: 0 }, online: false },
    });
    renderScreen(<PaymentLinksPage />, { path: '/payment-links' });
    expect(await screen.findByText('سارة')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'اربطها الآن' })).toHaveAttribute(
      'href',
      '/payment-links/settings',
    );
  });

  it('asks for an amount in riyals, and checks what is typed first', async () => {
    const api = await mocked();
    api.create.mockResolvedValue(link);
    api.get.mockResolvedValue(link);
    renderScreen(<PaymentLinkPage />, { path: PATHS, at: '/payment-links/new' });
    await userEvent.type(screen.getByLabelText('اسم العميل'), 'سارة');
    await userEvent.type(screen.getByLabelText(/جواله/), '123');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الرابط' }));
    expect(await screen.findByText(/رقم جوال سعوديًا/)).toBeInTheDocument();
    expect(api.create).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText(/جواله/));
    await userEvent.type(screen.getByLabelText('المبلغ'), '1500');
    await userEvent.type(screen.getByLabelText('مقابل ماذا'), 'دفعة أولى');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الرابط' }));
    await waitFor(() =>
      expect(api.create).toHaveBeenCalledWith({
        ...{ payerName: 'سارة', payerPhone: null, payerEmail: null, payBy: null },
        ...{ description: 'دفعة أولى', amount: 150_000 },
      }),
    );
    expect(await screen.findByText('https://app.test/pay/abc')).toBeInTheDocument();
  });

  it('goes to its payer by WhatsApp or SMS, and is written down when paid another way', async () => {
    const api = await mocked();
    api.get.mockResolvedValue(link);
    api.send.mockResolvedValue(undefined);
    api.markPaid.mockResolvedValue({ ...paid, paidVia: 'manual', paidNote: 'حوالة' });
    open();
    const whatsapp = await screen.findByRole('link', { name: 'واتساب' });
    expect(decodeURIComponent(whatsapp.getAttribute('href')!)).toContain(link.url);
    expect(whatsapp.getAttribute('href')).toContain('wa.me/966551234567');
    // No email is known: only what can reach them is offered.
    expect(screen.queryByRole('button', { name: 'أرسله بالبريد' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أرسله برسالة جوال' }));
    expect(api.send).toHaveBeenCalledWith('l1', { channels: ['sms'] });
    await userEvent.click(screen.getByRole('button', { name: 'وصل المبلغ بطريقة أخرى' }));
    await userEvent.type(screen.getByLabelText('كيف وصل'), 'حوالة');
    await userEvent.click(screen.getByRole('button', { name: 'سجّله مدفوعًا' }));
    expect(api.markPaid).toHaveBeenCalledWith('l1', 'حوالة');
  });

  it('gives back no more than is left, with a reason', async () => {
    const api = await mocked();
    api.get.mockResolvedValue(paid);
    api.refund.mockResolvedValue(paid);
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'أعد المبلغ' }));
    const dialog = within(screen.getByRole('dialog'));
    const amount = dialog.getByLabelText('المبلغ المُعاد');
    await userEvent.clear(amount);
    await userEvent.type(amount, '2000');
    await userEvent.click(dialog.getByRole('button', { name: 'أعد المبلغ' }));
    expect(dialog.getByText(/أكثر مما بقي/)).toBeInTheDocument();
    expect(api.refund).not.toHaveBeenCalled();
    await userEvent.clear(amount);
    await userEvent.type(amount, '500');
    await userEvent.type(dialog.getByLabelText('السبب'), 'فرق سعر');
    await userEvent.click(dialog.getByRole('button', { name: 'أعد المبلغ' }));
    expect(api.refund).toHaveBeenCalledWith('l1', { amount: 50_000, reason: 'فرق سعر' });
  });

  it('asks a person about a refund whose answer was lost, and only who may', async () => {
    const api = await mocked();
    const lost: PaymentLinkDetail = {
      ...{ ...paid, refundable: 100_000 },
      refunds: [
        {
          ...{ id: 'r1', amount: 50_000, reason: 'فرق', status: 'unknown', problem: 'no answer' },
          ...{ requestedBy: null, createdAt: '2026-12-30T11:00:00.000Z', settledAt: null },
        },
      ],
      extra: [{ provider: 'tap', providerPaymentId: 'chg_2' }],
    };
    api.get.mockResolvedValue(lost);
    api.settleRefund.mockResolvedValue(paid);
    const shown = open(['payment-links:view']);
    expect(await screen.findByText(/دفع العميل هذا الرابط مرتين/)).toHaveTextContent('chg_2');
    expect(screen.queryByRole('button', { name: 'أُعيد فعلًا' })).not.toBeInTheDocument();
    shown.unmount();
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'أُعيد فعلًا' }));
    expect(api.settleRefund).toHaveBeenCalledWith('l1', 'r1', 'done');
  });

  it('is made from a record’s own page, for what the API says it comes to', async () => {
    const api = await mocked();
    api.list.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
    });
    api.forRecord.mockResolvedValue(link);
    const record = { subjectType: 'bookings', subjectId: 'b1' };
    renderScreen(<PaymentCard record={record} />);
    await userEvent.click(await screen.findByRole('button', { name: 'أنشئ رابط دفع' }));
    expect(api.forRecord).toHaveBeenCalledWith(record);
  });

  it('keeps the gateway’s key hidden, and tries it before it is saved', async () => {
    const api = await mocked();
    const settings: PaymentGatewaySettings = {
      ...{ provider: 'tap', webhookUrl: 'https://api.test/hook' },
      providers: [
        {
          ...{ name: 'tap', splits: false, on: true },
          fields: [
            { key: 'secretKey', kind: 'secret', required: true, choices: [], value: '…1234' },
          ],
        },
        {
          ...{ name: 'tamara', splits: true, on: false },
          fields: [
            { key: 'apiToken', kind: 'secret', required: true, choices: [], value: null },
            {
              ...{ key: 'mode', kind: 'choice', required: true, value: null },
              choices: ['live', 'test'],
            },
          ],
        },
      ],
    };
    api.settings.mockResolvedValue(settings);
    api.testSettings.mockResolvedValue({ result: 'ok', code: 'GATEWAY_OK', meta: {} });
    api.saveSettings.mockResolvedValue(settings);
    renderScreen(<PaymentSettingsPage />);
    const key = await screen.findByLabelText('المفتاح السري');
    expect(key).toHaveValue('');
    await userEvent.type(key, 'sk_live_9');
    await userEvent.click(screen.getByRole('button', { name: 'جرّب المفاتيح' }));
    expect(await screen.findByText('قبلت البوابة مفاتيحك.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ واستخدمه' }));
    expect(api.saveSettings).toHaveBeenCalledWith({
      ...{ provider: 'tap', values: { secretKey: 'sk_live_9' } },
    });
    // One that splits is set beside it, and only what is on is turned off.
    await userEvent.click(
      within(screen.getByRole('radiogroup', { name: 'التقسيط' })).getByRole('radio'),
    );
    expect(screen.queryByRole('button', { name: /^أوقف/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('رمز API'), 'tok');
    await userEvent.selectOptions(screen.getByLabelText('البيئة'), 'تجريبية');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ واستخدمه' }));
    expect(api.saveSettings).toHaveBeenLastCalledWith({
      ...{ provider: 'tamara', values: { apiToken: 'tok', mode: 'test' } },
    });
  });
});

describe('the page a payer opens', () => {
  const open = (at = '/pay/abc') =>
    renderScreen(<PayPage />, { path: '/pay/:token', at, permissions: [] });

  it('says who asks and for how much, and leads to the gateway', async () => {
    const api = await mocked();
    api.pay.view.mockResolvedValue(asked);
    api.pay.checkout.mockResolvedValue({ redirectUrl: '#gateway' });
    open();
    expect(await screen.findByText('شركة الأفق تطلب منك')).toBeInTheDocument();
    expect(screen.getByText(/1,500/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'ادفع الآن' }));
    expect(api.pay.checkout).toHaveBeenCalledWith('abc', { way: 'online' });
  });

  it('offers to split it, and asks for what that needs alone', async () => {
    const api = await mocked();
    api.pay.view.mockResolvedValue({
      ...asked,
      ways: [
        { way: 'mada', needs: [] },
        { way: 'tabby', needs: ['email', 'city'] },
      ],
    });
    api.pay.checkout.mockRejectedValueOnce(new Error('declined'));
    open();
    expect(await screen.findByRole('radio', { name: 'بطاقة مدى' })).toBeChecked();
    expect(screen.queryByLabelText('المدينة')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /تابي/ }));
    // Nothing is asked of the gateway before it is all written.
    await userEvent.click(screen.getByRole('button', { name: 'ادفع الآن' }));
    expect(screen.getByLabelText('المدينة')).toBeInvalid();
    expect(api.pay.checkout).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('بريدك الإلكتروني'), 'a@example.com');
    await userEvent.type(screen.getByLabelText('المدينة'), 'الرياض');
    await userEvent.click(screen.getByRole('button', { name: 'ادفع الآن' }));
    expect(api.pay.checkout).toHaveBeenCalledWith('abc', {
      ...{ way: 'tabby', email: 'a@example.com', city: 'الرياض' },
    });
    // Declined: another way is still open to them.
    await userEvent.click(screen.getByRole('radio', { name: 'بطاقة مدى' }));
    expect(screen.getByRole('button', { name: 'ادفع الآن' })).toBeEnabled();
  });

  it('asks the gateway when the payer is back, and never believes the address', async () => {
    const api = await mocked();
    api.pay.confirm.mockResolvedValueOnce(asked);
    open('/pay/abc?back=1');
    expect(await screen.findByText(/لم يصلنا تأكيد الدفع/)).toBeInTheDocument();
    expect(api.pay.view).not.toHaveBeenCalled();
    api.pay.confirm.mockResolvedValueOnce({
      ...{ ...asked, status: 'paid', paidAt: '2026-12-30T10:00:00.000Z' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'تحقق من جديد' }));
    expect(await screen.findByText('وصل المبلغ، شكرًا لك')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ادفع الآن' })).not.toBeInTheDocument();
  });

  it('takes nothing once it is over, nor while no gateway is set', async () => {
    const api = await mocked();
    api.pay.view.mockResolvedValueOnce({ ...asked, expired: true });
    const first = open();
    expect(await screen.findByText('انتهت مدة هذا الرابط')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ادفع الآن' })).not.toBeInTheDocument();
    first.unmount();
    api.pay.view.mockResolvedValueOnce({ ...asked, online: false });
    const second = open();
    expect(await screen.findByText(/الدفع الإلكتروني غير متاح/)).toBeInTheDocument();
    second.unmount();
    api.pay.view.mockRejectedValueOnce(new Error('404'));
    open();
    expect(await screen.findByText('هذا الرابط غير صحيح')).toBeInTheDocument();
  });
});
