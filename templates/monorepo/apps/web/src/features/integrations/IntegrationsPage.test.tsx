import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IntegrationField, IntegrationService } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { IntegrationsPage } from './IntegrationsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { integrations: { list: vi.fn(), test: vi.fn(), save: vi.fn(), release: vi.fn() } },
}));

const field = (
  key: string,
  value: string | null = null,
  kind: IntegrationField['kind'] = 'text',
): IntegrationField => ({ key, value, kind, required: true });
const email: IntegrationService = {
  ...{ service: 'email', source: 'admin', provider: 'resend', serverProvider: null },
  mayBeOff: false,
  webhookUrl: null,
  providers: [
    { name: 'smtp', fields: [field('host'), field('port'), field('from')] },
    { name: 'resend', fields: [field('apiKey', '…1234', 'secret'), field('from', 'a@acme.sa')] },
  ],
  lastTest: null,
};
const sms: IntegrationService = {
  ...{ service: 'sms', source: 'none', provider: null, serverProvider: null, mayBeOff: true },
  webhookUrl: null,
  providers: [{ name: 'taqnyat', fields: [field('apiKey', null, 'secret'), field('sender')] }],
  lastTest: null,
};

const payments: IntegrationService = {
  ...{ service: 'payments', source: 'admin', provider: 'moyasar', serverProvider: null },
  mayBeOff: true,
  webhookUrl: 'https://api.acme.sa/api/v1/subscriptions/webhook',
  providers: [{ name: 'moyasar', fields: [field('secretKey', '…1234', 'secret')] }],
  lastTest: null,
};

describe('the app’s services', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.clearAllMocks();
    vi.mocked(api.integrations.list).mockResolvedValue([email, sms]);
  });
  const part = async (name: string) => within(await screen.findByRole('form', { name }));

  it('tries what is in use, and shows how it went', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.integrations.test).mockResolvedValue({
      ...{ result: 'fail', code: 'SEND_FAILED', meta: { said: 'HTTP 401' } },
      testedAt: '2026-12-01T09:00:00Z',
    });
    renderScreen(<IntegrationsPage />, {
      permissions: ['integrations:view', 'integrations:update'],
    });
    const form = await part('البريد الإلكتروني');
    expect(form.getByRole('button', { name: 'احفظ واستخدمه' })).toBeDisabled();
    await userEvent.click(form.getByRole('button', { name: 'أرسل رسالة تجريبية' }));
    expect(await form.findByText(/رفض مزود الخدمة الإرسال: HTTP 401/)).toBeInTheDocument();
    expect(api.integrations.test).toHaveBeenCalledWith('email', {});
  });

  it('saves another provider with what it asks for, a kept key never shown', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.integrations.save).mockResolvedValue(sms);
    renderScreen(<IntegrationsPage />, {
      permissions: ['integrations:view', 'integrations:update'],
    });
    const mail = await part('البريد الإلكتروني');
    expect(mail.getByLabelText('مفتاح API')).toHaveValue('');
    const form = await part('رسائل الجوال (SMS)');
    await userEvent.type(form.getByLabelText('مفتاح API'), 'k1');
    await userEvent.type(form.getByLabelText('اسم المرسل المعتمد'), 'Acme');
    await userEvent.click(form.getByRole('button', { name: 'احفظ واستخدمه' }));
    await waitFor(() =>
      expect(api.integrations.save).toHaveBeenCalledWith('sms', {
        provider: 'taqnyat',
        values: { apiKey: 'k1', sender: 'Acme' },
      }),
    );
    expect(await screen.findByText('حُفظ، وبدأ استخدامه.')).toBeInTheDocument();
  });

  it('tries the gateway’s keys, and shows where it tells of a payment', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.integrations.list).mockResolvedValue([payments]);
    vi.mocked(api.integrations.test).mockResolvedValue({
      ...{ result: 'warn', code: 'GATEWAY_TEST_KEYS', meta: {} },
      testedAt: '2026-12-01T09:00:00Z',
    });
    renderScreen(<IntegrationsPage />, {
      permissions: ['integrations:view', 'integrations:update'],
    });
    const form = await part('بوابة الدفع');
    expect(form.getByText(payments.webhookUrl!)).toBeInTheDocument();
    await userEvent.click(form.getByRole('button', { name: 'جرّب المفاتيح' }));
    expect(await form.findByText(/وهي مفاتيح تجريبية/)).toBeInTheDocument();
    expect(form.getByRole('radio', { name: /موقوفة/ })).toBeInTheDocument();
  });

  it('is only read by who may not change it', async () => {
    renderScreen(<IntegrationsPage />, { permissions: ['integrations:view'] });
    const form = await part('البريد الإلكتروني');
    expect(form.getByLabelText('المرسل')).toBeDisabled();
    expect(form.queryByRole('button', { name: 'أرسل رسالة تجريبية' })).not.toBeInTheDocument();
  });
});
