import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ApprovalRequest } from '@starter/api-types';
import { ago, approvalTone } from '@starter/shared';
import { Chip, ListRow, Money, Text } from '@/components/common';
import { space } from '@/theme';

/** A request: what is asked, by whom, and where it stands (its step, while it waits). */
export function ApprovalRow({ item: r, onPress }: { item: ApprovalRequest; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <ListRow onPress={onPress} accessibilityLabel={r.title}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={2} start>
            {r.title}
          </Text>
          <Text variant="small" color="muted" numberOfLines={1} start>
            {r.typeName} · {r.requester?.name ?? t('approvals.gone')}
          </Text>
          <Text variant="caption" color="faint" numberOfLines={1} start>
            {[r.stepName, ago(r.createdAt)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={styles.end}>
          {r.amount === null ? null : <Money halalas={r.amount} />}
          <Chip tone={approvalTone[r.status]} label={t(`approvals.statuses.${r.status}`)} />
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
