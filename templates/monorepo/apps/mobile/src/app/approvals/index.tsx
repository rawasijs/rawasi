import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { IconButton, PagedList, Segmented } from '@/components/common';
import { ApprovalRow } from '@/components/features/approvals/ApprovalRow';
import { useApprovalsData } from '@/hooks/useApprovalsData';
import { colors } from '@/theme';

/** What waits for me to agree, the oldest first; or what I asked for. */
export default function ApprovalsScreen() {
  const { t } = useTranslation();
  const list = useApprovalsData();
  return (
    <View style={styles.fill}>
      <Stack.Screen
        options={{
          title: t('approvals.title'),
          headerRight: () =>
            list.mayAsk ? (
              <IconButton icon="plus" label={t('approvals.add')} onPress={list.ask} color="brand" />
            ) : null,
        }}
      />
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(r) => r.id}
        renderItem={(r) => <ApprovalRow item={r} onPress={() => list.open(r.id)} />}
        header={
          <Segmented
            label={t('approvals.scope')}
            value={list.filters.scope}
            onChange={list.show}
            options={[
              { value: 'waiting', label: t('approvals.scopes.waiting') },
              { value: 'mine', label: t('approvals.scopes.mine') },
            ]}
          />
        }
        empty={{ title: t('approvals.empty') }}
        onRefresh={() => void list.refresh()}
        onMore={() => void list.loadMore()}
        onRetry={() => void list.retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.ground } });
