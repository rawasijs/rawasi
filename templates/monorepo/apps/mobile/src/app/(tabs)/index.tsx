import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Card,
  ErrorState,
  Icon,
  ScreenHeader,
  ScrollScreen,
  TabScreen,
  Text,
  type IconName,
} from '@/components/common';
import { useHomeData } from '@/hooks/useHomeData';
import { colors, radii, space } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const h = useHomeData();
  const count = (n: number | null, key: 'home.people' | 'home.roleCount') =>
    n === null ? t('common.loading') : t(key, { count: n });
  return (
    <TabScreen>
      <ScrollScreen>
        <ScreenHeader
          title={t('home.greeting', { name: h.user?.name ?? '' })}
          subtitle={h.organization?.name ?? t('app.name')}
        />
        <Text color="muted">{t('home.subtitle')}</Text>
        {h.status === 'error' ? (
          <ErrorState message={h.error ?? ''} onRetry={() => void h.reload()} />
        ) : (
          <View style={styles.cards}>
            {h.seePeople && (
              <Place
                icon="users"
                title={t('home.members')}
                text={t('home.membersText')}
                count={count(h.people, 'home.people')}
                onPress={() => router.navigate('/members')}
              />
            )}
            {h.seeRoles && (
              <Place
                icon="roles"
                title={t('home.roles')}
                text={t('home.rolesText')}
                count={count(h.roles, 'home.roleCount')}
              />
            )}
          </View>
        )}
      </ScrollScreen>
    </TabScreen>
  );
}

function Place({
  icon,
  title,
  text,
  count,
  onPress,
}: {
  icon: IconName;
  title: string;
  text: string;
  count: string;
  onPress?: () => void;
}) {
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}: ${count}`} style={styles.card}>
      <View style={styles.head}>
        <View style={styles.badge}>
          <Icon name={icon} color="brand" />
        </View>
        <Text variant="lead" display weight="semibold" style={styles.flex}>
          {title}
        </Text>
        {onPress ? <Icon name="forward" size={18} color="faint" /> : null}
      </View>
      <Text variant="small" color="muted">
        {text}
      </Text>
      <Text weight="semibold" color="ink2" numeric>
        {count}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space.md },
  card: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
