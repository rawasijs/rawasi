import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { HttpError } from '@rawasi/http';
import { act, renderHook } from '@testing-library/react-native';
import { Linking, Share } from 'react-native';
import { api, session } from '@/services/api';
import { useTwoFactorData } from './useTwoFactorData';

// The signed-in person, as the session holds them: one object until it changes.
const mockSignedIn = {
  status: 'signed-in',
  accessToken: 'a',
  user: { id: 'me', name: 'سارة', twoFactor: false, permissions: [], isAdmin: false },
};
jest.mock('@/services/api', () => ({
  api: {
    auth: {
      me: jest.fn(),
      twoFactor: { setup: jest.fn(), enable: jest.fn(), disable: jest.fn() },
    },
  },
  session: { subscribe: () => () => undefined, get: () => mockSignedIn, setUser: jest.fn() },
}));

const auth = api.auth as jest.Mocked<typeof api.auth>;
const twoFactor = auth.twoFactor as jest.Mocked<typeof api.auth.twoFactor>;
const setup = {
  secret: 'JBSWY3DPEHPK3PXP',
  otpauthUrl: 'otpauth://totp/App:sara%40example.com?secret=JBSWY3DPEHPK3PXP',
  qrCode: 'data:image/png;base64,AAAA',
};

describe('useTwoFactorData', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    twoFactor.setup.mockResolvedValue(setup);
    twoFactor.enable.mockResolvedValue({ recoveryCodes: ['abcde-fghij', 'klmno-pqrst'] });
    twoFactor.disable.mockResolvedValue(undefined);
    auth.me.mockResolvedValue({ ...mockSignedIn.user, twoFactor: true } as never);
  });

  it('sets up, opens the authenticator app here, and turns on with a code', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { result } = await renderHook(() => useTwoFactorData());
    expect(result.current.on).toBe(false);
    await act(() => result.current.start());
    expect(result.current.setup).toEqual(setup);
    await act(() => result.current.openApp());
    expect(open).toHaveBeenCalledWith(setup.otpauthUrl);

    await act(() => result.current.setCode(' 123456 '));
    await act(() => result.current.enable());
    expect(twoFactor.enable).toHaveBeenCalledWith('123456');
    expect(result.current.setup).toBeNull();
    expect(result.current.recoveryCodes).toEqual(['abcde-fghij', 'klmno-pqrst']);

    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await act(() => result.current.shareCodes());
    expect(share).toHaveBeenCalledWith({ message: 'abcde-fghij\nklmno-pqrst' });
    await act(() => result.current.saved());
    expect(result.current.recoveryCodes).toBeNull();
    expect(session.setUser).toHaveBeenCalledWith(expect.objectContaining({ twoFactor: true }));
  });

  it('says so when no authenticator app is on the phone', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'));
    const { result } = await renderHook(() => useTwoFactorData());
    await act(() => result.current.start());
    await act(() => result.current.openApp());
    expect(result.current.failure).toBe(
      'لا تطبيق مصادقة على هذا الجوال: ثبّت واحدًا، أو امسح الرمز من جهاز آخر.',
    );
  });

  it('shows the API’s refusal of a wrong code, and asks nothing without one', async () => {
    twoFactor.enable.mockRejectedValue(
      new HttpError({ status: 400, code: 'MFA_INVALID', message: 'x' }),
    );
    const { result } = await renderHook(() => useTwoFactorData());
    await act(() => result.current.start());
    await act(() => result.current.enable());
    expect(twoFactor.enable).not.toHaveBeenCalled();
    await act(() => result.current.setCode('000000'));
    await act(() => result.current.enable());
    expect(result.current.failure).toBe('الرمز غير صحيح، أو استُخدم من قبل.');
    expect(result.current.setup).toEqual(setup);
    expect(result.current.busy).toBe(false);
  });

  it('turns off with a code, and reads who I am again', async () => {
    const { result } = await renderHook(() => useTwoFactorData());
    await act(() => result.current.setCode('abcde-fghij'));
    await act(() => result.current.disable());
    expect(twoFactor.disable).toHaveBeenCalledWith('abcde-fghij');
    expect(auth.me).toHaveBeenCalled();
    expect(result.current.code).toBe('');
  });
});
