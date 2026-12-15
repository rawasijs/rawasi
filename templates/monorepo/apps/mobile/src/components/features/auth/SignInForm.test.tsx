import { describe, expect, it, jest } from '@jest/globals';
import { HttpError } from '@rawasi/http';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { api, session } from '@/services/api';
import { SignInForm } from './SignInForm';

jest.mock('@/services/api', () => ({
  api: { auth: { login: jest.fn() } },
  session: { start: jest.fn() },
}));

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
      expect(login).toHaveBeenCalledWith({ email: 'admin@example.com', password: 'secret-pass' }),
    );
    expect(await screen.findByText('البريد أو كلمة المرور غير صحيحة.')).toBeTruthy();
    expect(session.start).not.toHaveBeenCalled();
  });
});
