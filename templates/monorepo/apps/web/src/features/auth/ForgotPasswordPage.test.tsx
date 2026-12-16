import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ForgotPasswordPage } from './ForgotPasswordPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { auth: { password: { forgot: vi.fn(), reset: vi.fn() } } },
}));

describe('ForgotPasswordPage', () => {
  it('sends a code to the email, then resets with it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.password.forgot).mockResolvedValue(undefined);
    vi.mocked(api.auth.password.reset).mockResolvedValue(undefined);
    renderScreen(<ForgotPasswordPage />, { path: '/forgot-password' });
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), ' Sara@Example.com ');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الرمز' }));
    expect(api.auth.password.forgot).toHaveBeenCalledWith({ email: 'sara@example.com' });

    // Another code only after a minute.
    expect(await screen.findByRole('button', { name: 'أرسل رمزًا آخر' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('الرمز'), '12');
    await userEvent.type(screen.getByLabelText('كلمة المرور الجديدة'), 'a-new-passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));
    expect(await screen.findByText('الرمز ستة أرقام.')).toBeInTheDocument();
    expect(api.auth.password.reset).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('الرمز'), '3456');
    await userEvent.click(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));
    expect(api.auth.password.reset).toHaveBeenCalledWith({
      email: 'sara@example.com',
      code: '123456',
      password: 'a-new-passphrase',
    });
    // Then off to sign in with it.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'غيّر كلمة المرور' })).not.toBeInTheDocument(),
    );
  });

  it('sends it by SMS to a Saudi mobile, as +966…', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.password.forgot).mockResolvedValue(undefined);
    renderScreen(<ForgotPasswordPage />, { path: '/forgot-password' });
    await userEvent.click(screen.getByRole('button', { name: 'الجوال' }));
    await userEvent.type(screen.getByLabelText('رقم الجوال'), '123');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الرمز' }));
    expect(
      await screen.findByText('اكتب رقم جوال سعوديًا صحيحًا، مثل 0551234567.'),
    ).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('رقم الجوال'));
    await userEvent.type(screen.getByLabelText('رقم الجوال'), '0551234567');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الرمز' }));
    expect(api.auth.password.forgot).toHaveBeenLastCalledWith({ mobile: '+966551234567' });
  });
});
