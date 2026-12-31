import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PagedList, Segmented } from '@/components/common';
import { SiteMessageRow } from '@/components/features/site-messages/SiteMessageRow';
import { useSiteMessagesData } from '@/hooks/useSiteMessagesData';
import { colors } from '@/theme';

/** What visitors sent from the site: all of it, or the new. */
export default function SiteMessagesScreen() {
  const { t } = useTranslation();
  const list = useSiteMessagesData();
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: t('cms.messages.title') }} />
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(m) => m.id}
        renderItem={(m) => <SiteMessageRow item={m} onPress={() => list.open(m.id)} />}
        header={
          <Segmented
            label={t('cms.messages.title')}
            value={list.filters.status}
            onChange={list.showStatus}
            options={[
              { value: '', label: t('cms.messages.statuses.all') },
              { value: 'new', label: t('cms.messages.statuses.new') },
            ]}
          />
        }
        empty={{ title: t('cms.messages.empty') }}
        onRefresh={() => void list.refresh()}
        onMore={() => void list.loadMore()}
        onRetry={() => void list.retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.ground } });
