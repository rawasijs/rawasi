import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MyOrganization } from '@starter/api-types';
import { useToast } from '@/components/common';
import { api, session } from '@/services/api';
import { organizationChanged } from '@/store';
import { useActiveOrganization, useCan, useSession } from './useSession';

/**
 * The «more» tab: who is signed in, the organization they act in (and the others they may move
 * to), the other places, and signing out.
 */
export function useMoreData() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useSession();
  const { organizations, active } = useActiveOrganization();
  const { can } = useCan();

  /** Acts in another organization: the screens forget what they read in the last one. */
  const choose = (organization: MyOrganization) => {
    if (organization.id === active?.id) return;
    session.chooseOrganization(organization.id);
    organizationChanged();
    toast(t('organization.switcher.switched', { name: organization.name }));
  };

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

  return { user, can, signOut, organizations, active, choose };
}
