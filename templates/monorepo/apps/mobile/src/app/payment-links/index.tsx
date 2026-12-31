import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { IconButton, PagedList, SearchBar, Segmented } from '@/components/common';
import { PaymentLinkRow } from '@/components/features/payment-links/PaymentLinkRow';
import { usePaymentLinksData } from '@/hooks/usePaymentLinksData';
import type { PaymentLinksFilters } from '@/store';
import { colors, space } from '@/theme';

/** What customers were asked for: what waits, what was paid. */
export default function PaymentLinksScreen() {
  const { t } = useTranslation();
  const list = usePaymentLinksData();
  const statuses: { value: PaymentLinksFilters['status']; label: string }[] = [
    { value: '', label: t('common.all') },
    { value: 'pending', label: t('paymentLinks.statuses.pending') },
    { value: 'paid', label: t('paymentLinks.statuses.paid') },
  ];
  return (
    <View style={styles.fill}>
      <Stack.Screen
        options={{
          title: t('paymentLinks.title'),
          headerRight: () =>
            list.mayAsk ? (
              <IconButton
                icon="plus"
                label={t('paymentLinks.add')}
                onPress={list.ask}
                color="brand"
              />
            ) : null,
        }}
      />
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(l) => l.id}
        renderItem={(l) => <PaymentLinkRow item={l} onPress={() => list.open(l.id)} />}
        header={
          <View style={styles.header}>
            <SearchBar
              value={list.filters.search}
              onSearch={list.search}
              placeholder={t('paymentLinks.searchPlaceholder')}
            />
            <Segmented
              label={t('paymentLinks.statusLabel')}
              value={list.filters.status}
              onChange={list.showStatus}
              options={statuses}
            />
          </View>
        }
        empty={{ title: t('paymentLinks.empty') }}
        onRefresh={() => void list.refresh()}
        onMore={() => void list.loadMore()}
        onRetry={() => void list.retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  header: { gap: space.md },
});
