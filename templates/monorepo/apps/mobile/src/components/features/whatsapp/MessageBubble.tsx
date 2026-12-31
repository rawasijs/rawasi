import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { WhatsAppMessage } from '@starter/api-types';
import { ago } from '@starter/shared';
import { Text } from '@/components/common';
import { colors, radii, space } from '@/theme';

/** One message: ours at the start of the line, the customer's at its end. */
export function MessageBubble({ message: m }: { message: WhatsAppMessage }) {
  const { t } = useTranslation();
  const mine = m.direction === 'out';
  return (
    <View
      style={[styles.bubble, mine ? styles.mine : styles.theirs]}
      accessible
      accessibilityLabel={`${mine ? t('whatsapp.you') : t('whatsapp.customer')}: ${m.text ?? m.type}`}
    >
      <Text start selectable>
        {m.text ?? `[${m.type}]`}
      </Text>
      <Text variant="caption" color={m.status === 'failed' ? 'danger' : 'faint'} start>
        {[
          ago(m.at),
          mine && m.status && t(`whatsapp.statuses.${m.status}`),
          m.sentBy && t('whatsapp.sentBy', { name: m.sentBy.name }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radii.lg,
    maxWidth: '85%',
  },
  mine: { alignSelf: 'flex-start', backgroundColor: colors.brandSoft },
  theirs: { alignSelf: 'flex-end', backgroundColor: colors.surface },
});
