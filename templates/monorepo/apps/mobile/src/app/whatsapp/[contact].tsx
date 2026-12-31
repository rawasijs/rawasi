import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Button,
  ErrorState,
  FormError,
  Note,
  Skeleton,
  Text,
  TextField,
} from '@/components/common';
import { MessageBubble } from '@/components/features/whatsapp/MessageBubble';
import { useConversationData } from '@/hooks/useWhatsAppData';
import { colors, space } from '@/theme';

/** A conversation with a customer, the newest at the bottom, and answering it. */
export default function ConversationScreen() {
  const { t } = useTranslation();
  const { contact } = useLocalSearchParams<{ contact: string }>();
  const c = useConversationData(contact);
  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={96}
    >
      <Stack.Screen options={{ title: c.title }} />
      {!c.messages ? (
        <View style={styles.first}>
          {c.error ? (
            <ErrorState message={c.error} onRetry={() => void c.retry()} />
          ) : (
            <Skeleton rows={5} />
          )}
        </View>
      ) : c.messages.length === 0 ? (
        <View style={styles.first}>
          <Text color="muted">{t('whatsapp.noMessages')}</Text>
        </View>
      ) : (
        <FlatList
          inverted
          data={c.messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
        />
      )}
      {c.mayWrite && c.conversation ? (
        <View style={styles.composer}>
          <FormError message={c.failure} />
          {c.mayReply ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <TextField
                  label={t('whatsapp.reply')}
                  placeholder={t('whatsapp.placeholder')}
                  value={c.text}
                  onChangeText={c.setText}
                  multiline
                />
              </View>
              <Button
                title={t('whatsapp.send')}
                onPress={() => void c.send()}
                loading={c.busy}
                disabled={!c.text.trim()}
              />
            </View>
          ) : (
            <Note tone="warning" text={t('mobile.whatsapp.templateOnWeb')} />
          )}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  flex: { flex: 1 },
  first: { flex: 1, padding: space.lg },
  messages: { padding: space.lg, gap: space.sm },
  composer: {
    gap: space.sm,
    padding: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
});
