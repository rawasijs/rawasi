import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { LoadStatus } from '@/store';
import { colors, radii, space } from '@/theme';
import { Divider } from './ListRow';
import { EmptyState, ErrorState, Skeleton } from './States';
import { Text } from './Text';

/**
 * A list the API pages: the header scrolls with it, more rows load near the end, pull to refresh,
 * and the first load, the empty list and a failure each say so.
 */
export function PagedList<T>({
  items,
  status,
  error,
  total,
  keyOf,
  renderItem,
  header,
  empty,
  onRefresh,
  onMore,
  onRetry,
}: {
  items: T[];
  status: LoadStatus;
  error: string | null;
  total: number;
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactElement;
  header: ReactElement;
  empty: { title: string; text?: string; action?: { title: string; onPress: () => void } };
  onRefresh: () => void;
  onMore: () => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const first = status === 'loading' || status === 'idle';
  return (
    <FlatList
      data={items}
      keyExtractor={keyOf}
      renderItem={({ item, index }) => (
        <View
          style={[
            styles.item,
            index === 0 && styles.first,
            index === items.length - 1 && styles.last,
          ]}
        >
          {index > 0 && <Divider />}
          {renderItem(item)}
        </View>
      )}
      ListHeaderComponent={<View style={styles.header}>{header}</View>}
      ListEmptyComponent={
        first ? (
          <Skeleton rows={6} />
        ) : status === 'error' ? (
          <ErrorState message={error ?? ''} onRetry={onRetry} />
        ) : (
          <EmptyState title={empty.title} text={empty.text} action={empty.action} />
        )
      }
      ListFooterComponent={
        status === 'more' ? (
          <View style={styles.footer}>
            <ActivityIndicator color={colors.brand} />
            <Text variant="caption" color="faint">
              {t('common.loadingMore')}
            </Text>
          </View>
        ) : items.length > 0 ? (
          <Text variant="caption" color="faint" center style={styles.count}>
            {t('common.showing', { from: 1, to: items.length, total })}
          </Text>
        ) : undefined
      }
      contentContainerStyle={styles.content}
      onEndReachedThreshold={0.5}
      onEndReached={onMore}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={status === 'refreshing'}
          onRefresh={onRefresh}
          tintColor={colors.brand}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl },
  header: { gap: space.md, marginBottom: space.md },
  item: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderStartWidth: StyleSheet.hairlineWidth,
    borderEndWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  first: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
  },
  last: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: radii.lg,
    borderBottomRightRadius: radii.lg,
  },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: space.sm, padding: space.lg },
  count: { padding: space.lg },
});
