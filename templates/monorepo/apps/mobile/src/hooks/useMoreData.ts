import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
// rawasi:feature organizations
import type { MyOrganization } from '@starter/api-types';
import { useToast } from '@/components/common';
// rawasi:end organizations
import { api, session } from '@/services/api';
// rawasi:feature notifications
import { unregisterPush } from '@/services/push';
// rawasi:end notifications
// rawasi:feature organizations
import { organizationChanged } from '@/store';
import { useActiveOrganization } from './useSession';
// rawasi:end organizations
import { useCan, useSession } from './useSession';

/**
 * The «more» tab: who is signed in (with organizations, the one they act in and the others they
 * may move to), the other places, and signing out.
 */
export function useMoreData() {
  const { t } = useTranslation();
  const { user } = useSession();
  const { can } = useCan();
  // rawasi:feature organizations
  const toast = useToast();
  const { organizations, active } = useActiveOrganization();

  /** Acts in another organization: the screens forget what they read in the last one. */
  const choose = (organization: MyOrganization) => {
    if (organization.id === active?.id) return;
    session.chooseOrganization(organization.id);
    organizationChanged();
    toast(t('organization.switcher.switched', { name: organization.name }));
  };
  // rawasi:end organizations

  /** The line under the person's name: their role (with organizations, first the one where they act). */
  const roleLine =
    [
      // rawasi:feature organizations
      active && `${active.role.name} · ${active.name}`,
      // rawasi:end organizations
      user?.staffRole?.name,
    ].find(Boolean) ?? t('users.noRole');

  const leave = async () => {
    // rawasi:feature notifications
    // This phone stops getting the person's pushes, asked while their token still works.
    await unregisterPush();
    // rawasi:end notifications
    const refreshToken = session.refreshToken();
    // The refresh token is revoked on the server; the session ends here whatever it answers.
    const revoked = refreshToken ? api.auth.logout(refreshToken).catch(() => undefined) : null;
    session.end();
    await revoked;
  };

  const signOut = () => {
    if (Platform.OS === 'web') return void leave();
    Alert.alert(t('mobile.more.signOutConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('nav.signOut'), style: 'destructive', onPress: () => void leave() },
    ]);
  };

  return {
    user,
    can,
    signOut,
    roleLine,
    // rawasi:feature organizations
    organizations,
    active,
    choose,
    // rawasi:end organizations
  };
}
