import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { LoginPage } from './LoginPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { auth: { login: vi.fn(), signUpStatus: vi.fn().mockResolvedValue({ open: false }) } },
}));

describe('LoginPage', () => {
  it('says what is missing before asking the server', async () => {
    renderScreen(<LoginPage />, { path: '/login' });
    await userEvent.click(screen.getByRole('button', { name: 'دخول' }));
    expect(await screen.findAllByText('هذا الحقل مطلوب.')).toHaveLength(2);
    const { api } = await import('@/api/client');
    expect(api.auth.login).not.toHaveBeenCalled();
  });

  it('signs in with what was typed, and shows the API’s refusal in Arabic', async () => {
    const { api } = await import('@/api/client');
    const { HttpError } = await import('@rawasi/http');
    vi.mocked(api.auth.login).mockRejectedValue(
      new HttpError({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid' }),
    );
    renderScreen(<LoginPage />, { path: '/login' });
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), ' admin@example.com ');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'دخول' }));
    expect(api.auth.login).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'secret-pass',
      device: undefined,
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('البريد أو كلمة المرور غير صحيحة.');
  });

  it('asks for the authenticator code when the API wants it, and sends it with the password', async () => {
    const { api } = await import('@/api/client');
    const { HttpError } = await import('@rawasi/http');
    vi.mocked(api.auth.login).mockReset();
    vi.mocked(api.auth.login)
      .mockRejectedValueOnce(new HttpError({ status: 401, code: 'MFA_REQUIRED', message: 'x' }))
      .mockRejectedValueOnce(new HttpError({ status: 401, code: 'MFA_INVALID', message: 'x' }));
    renderScreen(<LoginPage />, { path: '/login' });
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), 'admin@example.com');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'دخول' }));

    const code = await screen.findByLabelText('رمز التحقق');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await userEvent.type(code, '123456');
    await userEvent.click(screen.getByRole('button', { name: 'تحقّق وادخل' }));
    expect(api.auth.login).toHaveBeenLastCalledWith({
      email: 'admin@example.com',
      password: 'secret-pass',
      code: '123456',
      device: undefined,
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('الرمز غير صحيح، أو استُخدم من قبل.');

    await userEvent.click(screen.getByRole('button', { name: 'رجوع' }));
    expect(screen.getByLabelText('كلمة المرور')).toBeInTheDocument();
  });

  it('links to a forgotten password', () => {
    renderScreen(<LoginPage />, { path: '/login' });
    expect(screen.getByRole('link', { name: 'نسيت كلمة المرور؟' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('shows the way to sign up only while the app takes sign-ups', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<LoginPage />, { path: '/login' });
    expect(
      await screen.findByText('لا حساب لك؟ اطلبه من مسؤول الحساب في جهتك.'),
    ).toBeInTheDocument();
    vi.mocked(api.auth.signUpStatus).mockResolvedValue({ open: true });
    renderScreen(<LoginPage />, { path: '/login' });
    expect(
      await screen.findByRole('link', { name: 'جديد هنا؟ أنشئ حسابًا لمنشأتك' }),
    ).toHaveAttribute('href', '/sign-up');
  });
});
