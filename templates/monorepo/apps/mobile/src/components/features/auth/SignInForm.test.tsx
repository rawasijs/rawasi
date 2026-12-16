import { describe, expect, it, jest } from '@jest/globals';
import { HttpError } from '@rawasi/http';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api, session } from '@/services/api';
import { deviceName } from '@/utils/device';
import { SignInForm } from './SignInForm';

jest.mock('@/services/api', () => ({
  api: { auth: { login: jest.fn() } },
  session: { start: jest.fn() },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const login = api.auth.login as jest.MockedFunction<typeof api.auth.login>;

describe('SignInForm', () => {
  it('says what is missing before asking the server', async () => {
    await render(<SignInForm />);
    await fireEvent.press(screen.getByRole('button', { name: 'دخول' }));
    expect(screen.getAllByText('هذا الحقل مطلوب.')).toHaveLength(2);
    expect(login).not.toHaveBeenCalled();
  });

  it('signs in with what was typed, and shows the API’s refusal in Arabic', async () => {
    login.mockRejectedValue(
      new HttpError({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid' }),
    );
    await render(<SignInForm />);
    await fireEvent.changeText(screen.getByLabelText('البريد الإلكتروني'), ' admin@example.com ');
    await fireEvent.changeText(screen.getByLabelText('كلمة المرور'), 'secret-pass');
    await fireEvent.press(screen.getByRole('button', { name: 'دخول' }));
    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({
        email: 'admin@example.com',
        password: 'secret-pass',
        device: deviceName(),
      }),
    );
    expect(await screen.findByText('البريد أو كلمة المرور غير صحيحة.')).toBeTruthy();
    expect(session.start).not.toHaveBeenCalled();
  });

  it('asks for the authenticator code when the API wants it, and sends it with the password', async () => {
    login.mockReset();
    login
      .mockRejectedValueOnce(new HttpError({ status: 401, code: 'MFA_REQUIRED', message: 'x' }))
      .mockRejectedValueOnce(new HttpError({ status: 401, code: 'MFA_INVALID', message: 'x' }));
    await render(<SignInForm />);
    await fireEvent.changeText(screen.getByLabelText('البريد الإلكتروني'), 'admin@example.com');
    await fireEvent.changeText(screen.getByLabelText('كلمة المرور'), 'secret-pass');
    await fireEvent.press(screen.getByRole('button', { name: 'دخول' }));
    const code = await screen.findByLabelText('رمز التحقق');
    await fireEvent.changeText(code, '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'تحقّق وادخل' }));
    await waitFor(() =>
      expect(login).toHaveBeenLastCalledWith({
        email: 'admin@example.com',
        password: 'secret-pass',
        code: '123456',
        device: deviceName(),
      }),
    );
    expect(await screen.findByText('الرمز غير صحيح، أو استُخدم من قبل.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'رجوع' }));
    expect(screen.getByLabelText('كلمة المرور')).toBeTruthy();
  });

  it('opens the forgotten password screen', async () => {
    await render(<SignInForm />);
    await fireEvent.press(screen.getByRole('button', { name: 'نسيت كلمة المرور؟' }));
    expect(router.push).toHaveBeenCalledWith('/forgot-password');
  });
});
