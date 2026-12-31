import { StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Divider,
  Icon,
  ListRow,
  ScreenHeader,
  ScrollScreen,
  Section,
  TabScreen,
  Text,
  type IconName,
} from '@/components/common';
import { useMoreData } from '@/hooks/useMoreData';
// rawasi:feature notifications
import { useUnreadNotifications } from '@/hooks/useNotificationsData';
// rawasi:end notifications
import { colors, radii, space } from '@/theme';

/** Who is signed in, the app's other places (those their permissions open), and signing out. */
export default function MoreScreen() {
  const { t } = useTranslation();
  const m = useMoreData();
  // rawasi:feature notifications
  const unread = useUnreadNotifications();
  // rawasi:end notifications
  const links: { href: Href; label: string; icon: IconName; permission: string }[] = [
    // rawasi:feature approvals
    {
      href: '/approvals',
      label: t('approvals.title'),
      icon: 'check',
      permission: 'approvals:view',
    },
    // rawasi:end approvals
    // rawasi:feature cms
    {
      href: '/site-messages',
      label: t('cms.messages.title'),
      icon: 'mail',
      permission: 'cms-messages:view',
    },
    // rawasi:end cms
    // rawasi:feature whatsapp
    {
      href: '/whatsapp',
      label: t('whatsapp.title'),
      icon: 'whatsapp',
      permission: 'whatsapp:view',
    },
    // rawasi:end whatsapp
    // rawasi:feature payment-links
    {
      href: '/payment-links',
      label: t('paymentLinks.title'),
      icon: 'card',
      permission: 'payment-links:view',
    },
    // rawasi:end payment-links
    // rawasi:feature invoicing
    {
      href: '/invoicing',
      label: t('invoicing.title'),
      icon: 'page',
      permission: 'invoicing-invoices:view',
    },
    // rawasi:end invoicing
    // rawasi:feature assistant
    { href: '/assistant', label: t('assistant.title'), icon: 'spark', permission: 'assistant:use' },
    // rawasi:end assistant
    // rawasi:links — `pnpm rawasi make:page` adds each page's link above this line
  ];
  const places = links.filter((l) => m.can(l.permission));
  // My own account: what anyone signed in may change about themselves.
  const account: { href: Href; label: string; icon: IconName }[] = [
    // rawasi:feature notifications
    {
      href: '/notifications',
      label: unread
        ? t('mobile.notifications.unreadCount', { count: unread })
        : t('notifications.title'),
      icon: 'bell',
    },
    {
      href: '/account/notifications',
      label: t('mobile.notifications.preferences'),
      icon: 'settings',
    },
    // rawasi:end notifications
    { href: '/account/password', label: t('account.password.title'), icon: 'lock' },
    { href: '/account/two-factor', label: t('account.twoFactor.title'), icon: 'roles' },
    { href: '/account/devices', label: t('account.sessions.title'), icon: 'device' },
    // rawasi:feature billing
    // My subscription: its plan, the invoice to pay, the plans (for those who may see it).
    ...(m.can('subscriptions:view')
      ? [
          {
            href: '/account/subscription' as const,
            label: t('subscription.title'),
            icon: 'card' as const,
          },
        ]
      : []),
    // rawasi:end billing
  ];
  return (
    <TabScreen>
      <ScrollScreen>
        <ScreenHeader title={t('mobile.more.title')} />
        {m.user ? (
          <Card style={styles.me}>
            <Avatar name={m.user.name} size={52} />
            <View style={styles.flex}>
              <Text weight="semibold" start>
                {m.user.name}
              </Text>
              <Text variant="small" color="muted" start>
                {m.user.email}
              </Text>
              <Text variant="caption" color="faint" start>
                {m.roleLine}
              </Text>
            </View>
          </Card>
        ) : null}
        {/* rawasi:feature organizations */}
        {m.organizations.length > 1 && (
          <Section title={t('mobile.more.organizations')}>
            <Text variant="small" color="muted">
              {t('mobile.more.organizationsHint')}
            </Text>
            <View style={styles.list}>
              {m.organizations.map((o, i) => {
                const chosen = o.id === m.active?.id;
                return (
                  <View key={o.id}>
                    {i > 0 && <Divider />}
                    <ListRow
                      onPress={() => m.choose(o)}
                      accessibilityLabel={o.name}
                      selected={chosen}
                      chevron={false}
                    >
                      <View style={styles.row}>
                        <Icon name="building" color={chosen ? 'brand' : 'faint'} />
                        <View style={styles.flex}>
                          <Text weight={chosen ? 'semibold' : 'medium'} start>
                            {o.isActive
                              ? o.name
                              : `${o.name} ${t('organization.switcher.suspended')}`}
                          </Text>
                          <Text variant="caption" color="faint" start>
                            {o.role.name}
                          </Text>
                        </View>
                        {chosen && <Icon name="check" color="brand" />}
                      </View>
                    </ListRow>
                  </View>
                );
              })}
            </View>
          </Section>
        )}
        {/* rawasi:end organizations */}
        <Section title={t('account.title')}>
          <View style={styles.list}>
            {account.map((l, i) => (
              <View key={l.label}>
                {i > 0 && <Divider />}
                <ListRow onPress={() => router.push(l.href)} accessibilityLabel={l.label}>
                  <View style={styles.row}>
                    <Icon name={l.icon} color="brand" />
                    <Text weight="medium">{l.label}</Text>
                  </View>
                </ListRow>
              </View>
            ))}
          </View>
        </Section>
        {places.length > 0 && (
          <View style={styles.list}>
            {places.map((l, i) => (
              <View key={l.label}>
                {i > 0 && <Divider />}
                <ListRow onPress={() => router.push(l.href)} accessibilityLabel={l.label}>
                  <View style={styles.row}>
                    <Icon name={l.icon} color="brand" />
                    <Text weight="medium">{l.label}</Text>
                  </View>
                </ListRow>
              </View>
            ))}
          </View>
        )}
        <View style={styles.list}>
          <ListRow onPress={m.signOut} accessibilityLabel={t('nav.signOut')} chevron={false}>
            <View style={styles.row}>
              <Icon name="logout" color="danger" />
              <Text weight="medium" color="danger">
                {t('nav.signOut')}
              </Text>
            </View>
          </ListRow>
        </View>
        <Text variant="caption" color="faint" center>
          {t('mobile.more.version', { version: Constants.expoConfig?.version ?? '' })}
        </Text>
      </ScrollScreen>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  me: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
