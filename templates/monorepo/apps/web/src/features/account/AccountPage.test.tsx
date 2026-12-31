import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeviceSession, Me, Page } from '@starter/api-types';
import type * as Browser from '@simplewebauthn/browser';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { AccountPage } from './AccountPage';

vi.mock('@/api/client', async (original) => {
  const real = await original<typeof Client>();
  return {
    ...real,
    api: {
      auth: {
        me: vi.fn(),
        password: { change: vi.fn() },
        twoFactor: { setup: vi.fn(), enable: vi.fn(), disable: vi.fn() },
        passkeys: {
          list: vi.fn().mockResolvedValue([]),
          ...{ start: vi.fn(), add: vi.fn(), remove: vi.fn() },
        },
        sessions: { list: vi.fn(), end: vi.fn(), endOthers: vi.fn() },
      },
    },
  };
});

// The device's own question is the browser's: here it is answered at once.
vi.mock('@simplewebauthn/browser', async (original) => ({
  ...(await original<typeof Browser>()),
  browserSupportsWebAuthn: () => true,
  startRegistration: vi.fn().mockResolvedValue({ id: 'cred' }),
}));

const me = (twoFactor: boolean): Me => ({
  id: 'u1',
  email: 'sara@example.com',
  name: 'سارة',
  mobile: null,
  locale: 'ar',
  isAdmin: false,
  twoFactor,
  staffRole: null,
  // rawasi:feature organizations
  organizations: [],
  // rawasi:end organizations
  permissions: [],
});
const device = (over: Partial<DeviceSession>): DeviceSession => ({
  id: 's1',
  device: 'Chrome · Windows',
  createdAt: '2026-12-01T09:00:00Z',
  lastUsedAt: '2026-12-14T08:00:00Z',
  current: false,
  ...over,
});
const page = (data: DeviceSession[]): Page<DeviceSession> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

describe('AccountPage', () => {
  beforeEach(async () => {
    const { api, session } = await import('@/api/client');
    session.start({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
      refreshExpiresAt: '2026-12-21T09:00:00Z',
      user: me(false),
    });
    vi.mocked(api.auth.sessions.list).mockResolvedValue(
      page([device({ id: 'here', device: 'Safari · iPhone', current: true }), device({})]),
    );
  });

  it('adds this device as a passkey after the password, and removes one', async () => {
    const { api } = await import('@/api/client');
    const { startRegistration } = await import('@simplewebauthn/browser');
    vi.mocked(api.auth.passkeys.list).mockResolvedValue([
      { id: 'p1', name: 'Safari · iPhone', createdAt: '2026-12-01T09:00:00Z', lastUsedAt: null },
    ]);
    vi.mocked(api.auth.passkeys.start).mockResolvedValue({ id: 'c1', options: { challenge: 'x' } });
    vi.mocked(startRegistration).mockRejectedValueOnce(
      Object.assign(new Error('closed'), { name: 'NotAllowedError' }),
    );
    renderScreen(<AccountPage />);
    const card = await screen.findByRole('region', { name: 'الدخول بالبصمة أو الوجه' });
    await userEvent.click(within(card).getByRole('button', { name: 'أضف هذا الجهاز' }));
    const dialog = await screen.findByRole('dialog', { name: 'تأكد أنك أنت' });
    await userEvent.type(within(dialog).getByLabelText('كلمة المرور'), 'secret-pass');
    const go = () => userEvent.click(within(dialog).getByRole('button', { name: 'أكمل' }));
    await go();
    // Closing the device's question is no failure.
    expect(await within(dialog).findByText('لم يكتمل على جهازك. جرّب من جديد.')).toBeVisible();
    await go();
    await waitFor(() => {
      expect(api.auth.passkeys.add).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'c1', response: { id: 'cred' } }),
      );
    });
    expect(api.auth.passkeys.start).toHaveBeenLastCalledWith('secret-pass');

    await userEvent.click(await screen.findByRole('button', { name: 'أزل Safari · iPhone' }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: /^إزالة/ })).getByRole('button', {
        name: 'أزل',
      }),
    );
    expect(api.auth.passkeys.remove).toHaveBeenCalledWith('p1');
  });

  it('lists my devices, and signs another one out', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.sessions.end).mockResolvedValue(undefined);
    renderScreen(<AccountPage />);
    const devices = await screen.findByRole('region', { name: 'الأجهزة' });
    expect(await within(devices).findByText('Safari · iPhone')).toBeInTheDocument();
    expect(within(devices).getByText('هذا الجهاز')).toBeInTheDocument();
    expect(
      within(devices).queryByRole('button', { name: 'تسجيل الخروج من Safari · iPhone' }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      within(devices).getByRole('button', { name: 'تسجيل الخروج من Chrome · Windows' }),
    );
    expect(api.auth.sessions.end).toHaveBeenCalledWith('s1');
    expect(await screen.findByText('خرج الجهاز من حسابك.')).toBeInTheDocument();
  });

  it('turns two-step sign-in on: the QR code, a code, then the recovery codes once', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.twoFactor.setup).mockResolvedValue({
      secret: 'JBSWY3DPEHPK3PXP',
      otpauthUrl: 'otpauth://totp/x',
      qrCode: 'data:image/png;base64,AAAA',
    });
    vi.mocked(api.auth.twoFactor.enable).mockResolvedValue({
      recoveryCodes: ['abcde-fghij', 'klmno-pqrst'],
    });
    vi.mocked(api.auth.me).mockResolvedValue(me(true));
    renderScreen(<AccountPage />);
    const card = screen.getByRole('region', { name: 'التحقق بخطوتين' });
    await userEvent.click(within(card).getByRole('button', { name: 'فعّل التحقق بخطوتين' }));
    expect(await within(card).findByRole('img')).toHaveAttribute(
      'src',
      'data:image/png;base64,AAAA',
    );
    expect(within(card).getByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    await userEvent.type(within(card).getByLabelText('الرمز من التطبيق'), '123456');
    await userEvent.click(within(card).getByRole('button', { name: 'فعّل' }));
    expect(api.auth.twoFactor.enable).toHaveBeenCalledWith('123456');
    expect(await within(card).findByText('abcde-fghij')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'حفظتها' }));
    await waitFor(() => expect(api.auth.me).toHaveBeenCalled());
    expect(await within(card).findByText(/مفعّل: يُطلب/)).toBeInTheDocument();
  });

  it('changes my password with the current one', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.password.change).mockResolvedValue(undefined);
    renderScreen(<AccountPage />);
    const card = screen.getByRole('region', { name: 'كلمة المرور' });
    await userEvent.type(within(card).getByLabelText('كلمة المرور الحالية'), 'old-pass');
    await userEvent.type(within(card).getByLabelText('كلمة المرور الجديدة'), 'short');
    await userEvent.click(within(card).getByRole('button', { name: 'غيّر كلمة المرور' }));
    expect(await within(card).findByText('كلمة المرور 8 أحرف على الأقل.')).toBeInTheDocument();
    await userEvent.type(within(card).getByLabelText('كلمة المرور الجديدة'), '-made-longer');
    await userEvent.click(within(card).getByRole('button', { name: 'غيّر كلمة المرور' }));
    expect(api.auth.password.change).toHaveBeenCalledWith({
      currentPassword: 'old-pass',
      newPassword: 'short-made-longer',
    });
    expect(await screen.findByText('تغيّرت كلمة المرور.')).toBeInTheDocument();
  });
});
