import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TaxInvoiceSummary } from '@starter/api-types';
import { instantDate, invoiceStatusTone, zatcaTone } from '@starter/shared';
import { Chip, ListRow, Money, Text } from '@/components/common';
import { space } from '@/theme';

/** An invoice or credit note: its number (or «draft»), the buyer, the total and where it stands. */
export function TaxInvoiceRow({ item, onPress }: { item: TaxInvoiceSummary; onPress: () => void }) {
  const { t } = useTranslation();
  const number = item.number ?? t('invoicing.draftNumber');
  return (
    <ListRow onPress={onPress} accessibilityLabel={number}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={1} start>
            {number} · {t(`invoicing.kinds.${item.kind}`)}
          </Text>
          <Text variant="small" color="muted" numberOfLines={1} start>
            {item.buyerName ?? t('invoicing.noBuyer')}
          </Text>
          {item.issuedAt ? (
            <Text variant="caption" color="faint" start>
              {instantDate(item.issuedAt)}
            </Text>
          ) : null}
        </View>
        <View style={styles.end}>
          <Money halalas={item.grandTotal} weight="semibold" />
          {item.status === 'issued' && item.zatcaStatus !== 'off' ? (
            <Chip
              tone={zatcaTone[item.zatcaStatus]}
              label={t(`invoicing.zatcaStatuses.${item.zatcaStatus}`)}
            />
          ) : (
            <Chip
              tone={invoiceStatusTone(item.status)}
              label={t(`invoicing.statuses.${item.status}`)}
            />
          )}
        </View>
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  end: { alignItems: 'flex-end', gap: space.xs },
});
