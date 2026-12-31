import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { WhatsAppConversation } from '@starter/api-types';
import { ago } from '@starter/shared';
import { Avatar, Chip, ListRow, Text } from '@/components/common';
import { space } from '@/theme';

/** A conversation: the customer, the last thing said, and how many wait for an answer. */
export function ConversationRow({
  item: c,
  onPress,
}: {
  item: WhatsAppConversation;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const name = c.contactName || c.contact;
  return (
    <ListRow onPress={onPress} accessibilityLabel={name}>
      <View style={styles.row}>
        <Avatar name={name} />
        <View style={styles.flex}>
          <Text weight={c.unanswered ? 'bold' : 'medium'} numberOfLines={1} start>
            {name}
          </Text>
          {c.lastText ? (
            <Text variant="small" color="muted" numberOfLines={1} start>
              {c.lastDirection === 'out' ? `${t('whatsapp.you')}: ` : ''}
              {c.lastText}
            </Text>
          ) : null}
          <Text variant="caption" color="faint" start>
            {ago(c.lastMessageAt)}
          </Text>
        </View>
        {c.unanswered ? (
          <Chip tone="amber" label={t('whatsapp.unanswered', { count: c.unanswered })} />
        ) : null}
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
});
