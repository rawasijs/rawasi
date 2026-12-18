import { StyleSheet, View } from 'react-native';
import type { InAppNotification } from '@starter/api-types';
import { ago } from '@starter/shared';
import { Icon, ListRow, Text } from '@/components/common';
import { colors, space } from '@/theme';

/** One notification: its title (bold while unread), its words, and how long ago. */
export function NotificationRow({
  item,
  onPress,
}: {
  item: InAppNotification;
  onPress: () => void;
}) {
  const unread = !item.readAt;
  return (
    <ListRow onPress={onPress} accessibilityLabel={item.title}>
      <View style={styles.row}>
        <View style={[styles.dot, unread && styles.unread]} />
        <View style={styles.flex}>
          <Text weight={unread ? 'semibold' : 'medium'} numberOfLines={1} start>
            {item.title}
          </Text>
          <Text variant="small" color="muted" numberOfLines={2} start>
            {item.body}
          </Text>
          <Text variant="caption" color="faint" start>
            {ago(item.createdAt)}
          </Text>
        </View>
        <Icon name="bell" color={unread ? 'brand' : 'faint'} />
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  unread: { backgroundColor: colors.brand },
});
