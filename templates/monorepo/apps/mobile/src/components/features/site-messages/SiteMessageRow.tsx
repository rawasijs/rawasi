import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CmsMessage } from '@starter/api-types';
import { ago } from '@starter/shared';
import { Chip, ListRow, Text } from '@/components/common';
import { space } from '@/theme';

/** A message from the site: who sent it and how it begins; bold while nobody opened it. */
export function SiteMessageRow({ item: m, onPress }: { item: CmsMessage; onPress: () => void }) {
  const { t } = useTranslation();
  const begins = m.subject ?? m.form?.name ?? (m.body || t('cms.messages.noText'));
  return (
    <ListRow onPress={onPress} accessibilityLabel={m.name}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text weight={m.readAt ? 'medium' : 'bold'} numberOfLines={1} start>
            {m.name}
          </Text>
          <Text variant="small" color="muted" numberOfLines={2} start>
            {begins}
          </Text>
          <Text variant="caption" color="faint" start>
            {ago(m.createdAt)}
          </Text>
        </View>
        {m.readAt ? null : <Chip tone="brand" label={t('cms.messages.new')} />}
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
});
