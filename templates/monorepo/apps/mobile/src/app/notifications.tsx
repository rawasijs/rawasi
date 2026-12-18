import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, PagedList, Segmented } from '@/components/common';
import { NotificationRow } from '@/components/features/notifications/NotificationRow';
import { useNotificationsData } from '@/hooks/useNotificationsData';
import { colors, space } from '@/theme';

/** My notifications, newest first: all or the unread, each opening where it points. */
export default function NotificationsScreen() {
  const { t } = useTranslation();
  const n = useNotificationsData();
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: t('notifications.title') }} />
      <PagedList
        items={n.items}
        status={n.status}
        error={n.error}
        total={n.total}
        keyOf={(x) => x.id}
        renderItem={(x) => <NotificationRow item={x} onPress={() => void n.open(x)} />}
        header={
          <View style={styles.header}>
            <Segmented
              label={t('notifications.title')}
              value={n.filters.unread ? 'unread' : 'all'}
              onChange={(v) => n.showUnread(v === 'unread')}
              options={[
                { value: 'all', label: t('notifications.all') },
                { value: 'unread', label: t('notifications.unread') },
              ]}
            />
            {n.items.some((x) => !x.readAt) ? (
              <Button
                title={t('notifications.readAll')}
                variant="secondary"
                onPress={() => void n.readAll()}
              />
            ) : null}
          </View>
        }
        empty={{ title: n.filters.unread ? t('notifications.noUnread') : t('notifications.empty') }}
        onRefresh={() => void n.refresh()}
        onMore={() => void n.loadMore()}
        onRetry={() => void n.retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  header: { gap: space.md },
});
