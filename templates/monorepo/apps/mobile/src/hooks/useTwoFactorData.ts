import { useState } from 'react';
import { Linking, Share } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TwoFactorSetup } from '@starter/api-types';
import { useToast } from '@/components/common';
import { api, session } from '@/services/api';
import { errorMessage } from '@/utils/errors';
import { useSession } from './useSession';

/** Reads who I am again, so the screen (and `twoFactor`) shows what the API now says. */
const refreshMe = () => api.auth.me().then(session.setUser, () => undefined);

/**
 * Two-step sign-in on the phone: the authenticator app is often on this same phone, so the setup
 * opens it (`otpauth://`) as well as showing the QR code and the key for another device. The
 * recovery codes are shown once and can be shared to where the person keeps such things.
 */
export function useTwoFactorData() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useSession();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  /** Runs a call with the busy state and the failure line around it. */
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setFailure(null);
    try {
      await work();
    } catch (e) {
      setFailure(errorMessage(e));
    }
    setBusy(false);
  };

  return {
    on: !!user?.twoFactor,
    setup,
    recoveryCodes,
    code,
    setCode,
    busy,
    failure,
    start: () =>
      run(async () => {
        setCode('');
        setSetup(await api.auth.twoFactor.setup());
      }),
    cancel: () => {
      setFailure(null);
      setSetup(null);
    },
    openApp: () => {
      if (!setup) return Promise.resolve();
      return Linking.openURL(setup.otpauthUrl).catch(() => setFailure(t('mobile.account.noApp')));
    },
    enable: () => {
      if (!code.trim()) return Promise.resolve();
      return run(async () => {
        const { recoveryCodes: codes } = await api.auth.twoFactor.enable(code.trim());
        setSetup(null);
        setCode('');
        setRecoveryCodes(codes);
      });
    },
    shareCodes: () =>
      recoveryCodes
        ? Share.share({ message: recoveryCodes.join('\n') }).then(
            () => undefined,
            () => undefined,
          )
        : Promise.resolve(),
    /** The codes are kept: two-step sign-in is now on. */
    saved: async () => {
      setRecoveryCodes(null);
      await refreshMe();
      toast(t('account.twoFactor.enabled'));
    },
    disable: () => {
      if (!code.trim()) return Promise.resolve();
      return run(async () => {
        await api.auth.twoFactor.disable(code.trim());
        setCode('');
        await refreshMe();
        toast(t('account.twoFactor.disabled'));
      });
    },
  };
}
