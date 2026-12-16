import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { ToastProvider } from '@/components/common';
import { api } from '@/services/api';
import { ForgotPasswordForm } from './ForgotPasswordForm';

jest.mock('@/services/api', () => ({
  api: { auth: { password: { forgot: jest.fn(), reset: jest.fn() } } },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const forgot = api.auth.password.forgot as jest.MockedFunction<typeof api.auth.password.forgot>;
const reset = api.auth.password.reset as jest.MockedFunction<typeof api.auth.password.reset>;
const screenWithToasts = () =>
  render(
    <ToastProvider>
      <ForgotPasswordForm />
    </ToastProvider>,
  );

describe('ForgotPasswordForm', () => {
  it('sends a code by SMS to a Saudi mobile, then resets with it', async () => {
    forgot.mockResolvedValue(undefined);
    reset.mockResolvedValue(undefined);
    await screenWithToasts();
    await fireEvent.press(screen.getByRole('tab', { name: 'الجوال' }));
    await fireEvent.changeText(screen.getByLabelText('رقم الجوال'), '123');
    await fireEvent.press(screen.getByRole('button', { name: 'أرسل الرمز' }));
    expect(await screen.findByText('اكتب رقم جوال سعوديًا صحيحًا، مثل 0551234567.')).toBeTruthy();
    expect(forgot).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('رقم الجوال'), '0551234567');
    await fireEvent.press(screen.getByRole('button', { name: 'أرسل الرمز' }));
    await waitFor(() => expect(forgot).toHaveBeenCalledWith({ mobile: '+966551234567' }));

    await fireEvent.changeText(await screen.findByLabelText('الرمز'), '١٢٣٤٥٦');
    await fireEvent.changeText(screen.getByLabelText('كلمة المرور الجديدة'), 'a-new-passphrase');
    await fireEvent.press(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));
    await waitFor(() =>
      expect(reset).toHaveBeenCalledWith({
        mobile: '+966551234567',
        code: '١٢٣٤٥٦',
        password: 'a-new-passphrase',
      }),
    );
    expect(router.back).toHaveBeenCalled();
  });

  it('checks the code and the password before asking the API', async () => {
    forgot.mockResolvedValue(undefined);
    reset.mockClear();
    await screenWithToasts();
    await fireEvent.changeText(screen.getByLabelText('البريد الإلكتروني'), 'Sara@Example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'أرسل الرمز' }));
    await waitFor(() => expect(forgot).toHaveBeenLastCalledWith({ email: 'sara@example.com' }));
    await fireEvent.changeText(await screen.findByLabelText('الرمز'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));
    expect(await screen.findByText('الرمز ستة أرقام.')).toBeTruthy();
    expect(screen.getByText('كلمة المرور 8 أحرف على الأقل.')).toBeTruthy();
    expect(reset).not.toHaveBeenCalled();
  });
});
