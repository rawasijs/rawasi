import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api, session } from '@/services/api';
import { useCan, useSession } from './useSession';

/** The «more» tab: who is signed in, the other places, and signing out. */
export function useMoreData() {
  const { t } = useTranslation();
  const { user } = useSession();
  const { can } = useCan();

  const leave = () => {
    const refreshToken = session.refreshToken();
    // The refresh token is revoked on the server; the session ends here whatever it answers.
    if (refreshToken) void api.auth.logout(refreshToken).catch(() => undefined);
    session.end();
  };

  const signOut = () => {
    if (Platform.OS === 'web') return leave();
    Alert.alert(t('mobile.more.signOutConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('nav.signOut'), style: 'destructive', onPress: leave },
    ]);
  };

  return { user, can, signOut };
}
