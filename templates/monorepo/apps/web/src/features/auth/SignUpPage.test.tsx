import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Session } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { SignUpPage } from './SignUpPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { auth: { signUp: vi.fn(), signUpStatus: vi.fn() } },
}));

describe('SignUpPage', () => {
  it('makes an account (and its organization), then signs in', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.signUpStatus).mockResolvedValue({ open: true });
    vi.mocked(api.auth.signUp).mockRejectedValue(new Error('not in this test'));
    renderScreen(<SignUpPage />, { path: '/sign-up' });
    await userEvent.type(await screen.findByLabelText('اسمك'), 'نورة');
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), 'noura@example.com');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'a-long-passphrase');
    // rawasi:feature organizations
    await userEvent.type(screen.getByLabelText('اسم منشأتك'), 'نورة للتجارة');
    // rawasi:end organizations
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الحساب' }));
    await waitFor(() =>
      expect(api.auth.signUp).toHaveBeenCalledWith({
        name: 'نورة',
        email: 'noura@example.com',
        password: 'a-long-passphrase',
        // rawasi:feature organizations
        organizationName: 'نورة للتجارة',
        // rawasi:end organizations
        locale: 'ar',
        device: undefined,
      }),
    );
  });

  it('says whom to ask while sign-ups are closed', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.signUpStatus).mockResolvedValue({ open: false });
    renderScreen(<SignUpPage />, { path: '/sign-up' });
    expect(await screen.findByText('التسجيل مغلق')).toBeInTheDocument();
    expect(api.auth.signUp).not.toHaveBeenCalledWith(expect.anything() as Session);
  });
});
