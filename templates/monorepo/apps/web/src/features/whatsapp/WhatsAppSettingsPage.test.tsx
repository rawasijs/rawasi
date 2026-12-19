import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WhatsAppNumber } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { WhatsAppSettingsPage } from './WhatsAppSettingsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { whatsapp: { number: vi.fn(), connect: vi.fn(), disconnect: vi.fn() } },
}));

const none: WhatsAppNumber = {
  connected: false,
  phoneNumberId: null,
  displayPhone: null,
  verifiedName: null,
  connectedAt: null,
  webhookReady: true,
  webhookPath: '/api/v1/whatsapp/webhook',
};
const connected: WhatsAppNumber = {
  ...none,
  connected: true,
  phoneNumberId: '1065',
  displayPhone: '+966 11 234 5678',
  verifiedName: 'Test Org',
  connectedAt: '2026-12-18T09:00:00Z',
};

describe('WhatsAppSettingsPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.whatsapp.number).mockResolvedValue(none);
    vi.mocked(api.whatsapp.connect).mockResolvedValue(connected);
    vi.mocked(api.whatsapp.disconnect).mockResolvedValue(undefined);
  });

  it('connects the number with its id and token, and shows where Meta sends messages', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<WhatsAppSettingsPage />);
    expect(await screen.findByText(/\/api\/v1\/whatsapp\/webhook$/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Phone number ID/), '1065');
    await userEvent.type(screen.getByLabelText(/access token/), 'EAAG-secret');
    expect(screen.getByLabelText(/access token/)).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'اربط الرقم' }));
    await waitFor(() =>
      expect(api.whatsapp.connect).toHaveBeenCalledWith({
        phoneNumberId: '1065',
        accessToken: 'EAAG-secret',
      }),
    );
  });

  it('shows the connected number, and disconnects it after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.whatsapp.number).mockResolvedValue(connected);
    renderScreen(<WhatsAppSettingsPage />);
    expect(await screen.findByText('+966 11 234 5678')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'افصل الرقم' }));
    const buttons = await screen.findAllByRole('button', { name: 'افصل الرقم' });
    await userEvent.click(buttons.at(-1)!);
    await waitFor(() => expect(api.whatsapp.disconnect).toHaveBeenCalled());
  });

  it('says when the app cannot receive messages yet, and shows no form to a reader', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.whatsapp.number).mockResolvedValue({ ...none, webhookReady: false });
    renderScreen(<WhatsAppSettingsPage />, { permissions: ['whatsapp-settings:view'] });
    expect(await screen.findByText(/WHATSAPP_APP_SECRET/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'اربط الرقم' })).not.toBeInTheDocument();
  });
});
