import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PaymentLink } from '@starter/api-types';
import { ago, paymentLinkState, paymentLinkTone } from '@starter/shared';
import { Chip, ListRow, Money, Text } from '@/components/common';
import { space } from '@/theme';

/** A link: who is asked, for what, how much, and whether it was paid. */
export function PaymentLinkRow({ item: l, onPress }: { item: PaymentLink; onPress: () => void }) {
  const { t } = useTranslation();
  const state = paymentLinkState(l);
  return (
    <ListRow onPress={onPress} accessibilityLabel={l.payerName}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={1} start>
            {l.payerName}
          </Text>
          <Text variant="small" color="muted" numberOfLines={1} start>
            {l.description}
          </Text>
          <Text variant="caption" color="faint" start>
            {ago(l.createdAt)}
          </Text>
        </View>
        <View style={styles.end}>
          <Money halalas={l.amount} />
          <Chip tone={paymentLinkTone[state]} label={t(`paymentLinks.statuses.${state}`)} />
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
