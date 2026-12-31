import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PagedList, SearchBar } from '@/components/common';
import { ConversationRow } from '@/components/features/whatsapp/ConversationRow';
import { useConversationsData } from '@/hooks/useWhatsAppData';
import { colors } from '@/theme';

/** The organization's WhatsApp conversations with its customers. */
export default function WhatsAppScreen() {
  const { t } = useTranslation();
  const list = useConversationsData();
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: t('whatsapp.title') }} />
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(c) => c.contact}
        renderItem={(c) => <ConversationRow item={c} onPress={() => list.open(c.contact)} />}
        header={
          <SearchBar
            value={list.filters.search}
            onSearch={list.search}
            placeholder={t('whatsapp.search')}
          />
        }
        empty={{ title: t(list.filters.search ? 'whatsapp.noMatch' : 'whatsapp.empty') }}
        onRefresh={() => void list.refresh()}
        onMore={() => void list.loadMore()}
        onRetry={() => void list.retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.ground } });
