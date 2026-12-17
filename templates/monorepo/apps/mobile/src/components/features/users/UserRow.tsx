import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { User } from '@starter/api-types';
import { activeTone } from '@starter/shared';
import { Avatar, Chip, ListRow, Text } from '@/components/common';
import { space } from '@/theme';

/** A person: name and email, role, and whether they can sign in. */
export function UserRow({ user, me, onPress }: { user: User; me: boolean; onPress?: () => void }) {
  const { t } = useTranslation();
  return (
    <ListRow onPress={onPress} accessibilityLabel={user.name}>
      <View style={styles.row}>
        <Avatar name={user.name} />
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={1} start>
            {user.name} {me ? t('common.you') : ''}
          </Text>
          <Text variant="small" color="muted" numberOfLines={1} start>
            {user.email}
          </Text>
          <Text variant="caption" color="faint" numberOfLines={1} start>
            {user.staffRole?.name ?? t('users.noRole')}
          </Text>
        </View>
        <Chip
          tone={activeTone(user.isActive)}
          label={t(user.isActive ? 'users.status.active' : 'users.status.inactive')}
        />
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
});
