import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ApiPage } from './ApiPage';
import { CallsPage } from './CallsPage';
import { ConnectPage } from './ConnectPage';
import { EVERYTHING, INFO, pageOf } from './fixtures';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    connections: {
      info: vi.fn(),
      createClient: vi.fn(),
      reference: vi.fn(),
      calls: vi.fn(),
      lookup: vi.fn(),
    },
  },
}));
const client = async () => vi.mocked((await import('@/api/client')).api.connections);
const teams = { key: 'teams', label: { ar: 'الفرق', en: 'Teams' } };

describe('ConnectPage', () => {
  beforeEach(async () => {
    (await client()).info.mockResolvedValue(INFO);
  });
  const open = () =>
    renderScreen(<ConnectPage />, { path: '/connections/connect', permissions: EVERYTHING });

  it('gives each program its own steps, with this app’s address in what to paste', async () => {
    open();
    expect(await screen.findByText('اضغط Add ثم Connect.')).toBeInTheDocument();
    // A public address: nothing to warn about.
    expect(screen.queryByText(/على جهازك فقط/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Gemini CLI' }));
    expect(
      screen.getByText(
        'gemini mcp add --scope user --transport http app-acme-sa https://app.acme.sa/api/v1/mcp',
      ),
    ).toBeInTheDocument();
  });

  it('makes the id and secret Gemini Enterprise asks for', async () => {
    const api = await client();
    api.createClient.mockResolvedValue({
      clientId: 'client-1',
      clientSecret: 'mcpsecret_test',
      authorizationUrl: 'https://app.acme.sa/connect',
      tokenUrl: 'https://app.acme.sa/api/v1/oauth/token',
      scope: 'app',
    });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Gemini Enterprise' }));
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ المعرّف والرمز' }));
    expect(await screen.findByText('mcpsecret_test')).toBeInTheDocument();
    expect(api.createClient).toHaveBeenCalledWith({
      name: 'Gemini Enterprise',
      redirectUri: 'https://vertexaisearch.cloud.google.com/oauth-redirect',
    });
  });
});

describe('ApiPage', () => {
  it('finds a route and shows how to call it', async () => {
    (await client()).reference.mockResolvedValue({
      url: 'https://app.acme.sa/api/v1',
      routes: [
        {
          method: 'POST',
          path: '/api/v1/teams',
          title: 'Create a team',
          permissions: ['teams:create'],
          resource: teams,
          fields: [{ name: 'name', in: 'body', type: 'string', required: true, description: null }],
        },
        {
          method: 'GET',
          path: '/api/v1/audit',
          title: 'The activity log',
          permissions: ['audit:view'],
          resource: { key: 'audit', label: { ar: 'سجل النشاطات', en: 'Activity log' } },
          fields: [],
        },
      ],
    });
    renderScreen(<ApiPage />, { path: '/connections/api', permissions: ['connections:view'] });
    await userEvent.type(await screen.findByLabelText('ابحث في المسارات'), 'فرق');
    expect(screen.queryByText('The activity log')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Create a team'));
    expect(await screen.findByText('teams:create')).toBeInTheDocument();
    expect(screen.getByLabelText('مثال')).toHaveTextContent('-d \'{"name":"…"}\'');
    // Making a key takes its own permission.
    expect(screen.queryByRole('link', { name: 'مفتاح جديد' })).not.toBeInTheDocument();
  });
});

describe('CallsPage', () => {
  it('says what each program asked for and what was refused', async () => {
    const api = await client();
    api.calls.mockResolvedValue(
      pageOf([
        {
          id: 'x1',
          connection: { id: 'c1', name: 'متجر' },
          method: 'POST',
          path: '/api/v1/teams',
          resource: teams,
          recordId: null,
          changes: true,
          status: 403,
          ok: false,
          ms: 12,
          at: '2026-12-18T09:00:00Z',
        },
      ]),
    );
    renderScreen(<CallsPage />, { path: '/connections/calls', permissions: ['connections:view'] });
    expect(await screen.findByText('تعديل في الفرق')).toBeInTheDocument();
    expect(screen.getByText('رُفض (403)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'التعديلات' }));
    expect(api.calls).toHaveBeenLastCalledWith(expect.objectContaining({ changes: 'true' }));
  });
});
