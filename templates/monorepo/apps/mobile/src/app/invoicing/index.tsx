import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PagedList, Segmented } from '@/components/common';
import { TaxInvoiceRow } from '@/components/features/invoicing/TaxInvoiceRow';
import { useTaxInvoicesData } from '@/hooks/useTaxInvoicesData';
import type { TaxInvoicesFilters } from '@/store';
import { colors, space } from '@/theme';

/** The tax invoices and credit notes, newest first. They are written on the web. */
export default function InvoicesScreen() {
  const { t } = useTranslation();
  const list = useTaxInvoicesData();
  const statuses: { value: TaxInvoicesFilters['status']; label: string }[] = [
    { value: '', label: t('notifications.all') },
    { value: 'draft', label: t('invoicing.statuses.draft') },
    { value: 'issued', label: t('invoicing.statuses.issued') },
  ];
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: t('invoicing.title') }} />
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(i) => i.id}
        renderItem={(i) => <TaxInvoiceRow item={i} onPress={() => list.open(i.id)} />}
        header={
          <View style={styles.header}>
            <Segmented
              label={t('invoicing.status')}
              value={list.filters.status}
              onChange={list.showStatus}
              options={statuses}
            />
          </View>
        }
        empty={{ title: t('invoicing.empty'), text: t('mobile.invoicing.editOnWeb') }}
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
