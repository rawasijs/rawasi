import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Card,
  FormError,
  IconButton,
  Note,
  ScrollScreen,
  Skeleton,
  Text,
  TextField,
} from '@/components/common';
import { useAssistantData } from '@/hooks/useAssistantData';
import { colors, radii, space } from '@/theme';

/** The assistant: ask in your own words; a change it proposes runs only on your Yes. */
export default function AssistantScreen() {
  const { t } = useTranslation();
  const a = useAssistantData();
  const [text, setText] = useState('');
  const send = () => {
    void a.ask(text);
    setText('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={96}
    >
      <Stack.Screen
        options={{
          title: t('assistant.title'),
          headerRight: () =>
            a.messages.length > 0 ? (
              <IconButton icon="plus" label={t('assistant.new')} onPress={a.restart} />
            ) : null,
        }}
      />
      <ScrollScreen>
        {!a.status ? (
          a.error ? (
            <FormError message={a.error} />
          ) : (
            <Skeleton rows={2} />
          )
        ) : !a.status.enabled ? (
          <Note text={t('assistant.off')} />
        ) : (
          <>
            {a.messages.length === 0 ? <Text color="muted">{t('assistant.empty')}</Text> : null}
            {a.messages.map((m) => (
              <View
                key={m.id}
                style={[styles.bubble, m.role === 'user' ? styles.mine : styles.theirs]}
              >
                <Text variant="caption" color="faint" start>
                  {t(`assistant.roles.${m.role}`)}
                </Text>
                <Text start selectable>
                  {m.text}
                </Text>
              </View>
            ))}
            {a.busy === 'ask' ? <Text color="muted">{t('assistant.thinking')}</Text> : null}
            {a.proposal ? (
              <Card style={styles.proposal}>
                <Text variant="caption" color="muted" start>
                  {t('assistant.proposal')}
                </Text>
                <Text weight="semibold" start>
                  {a.proposal.title}
                </Text>
                <View style={styles.actions}>
                  <Button
                    title={t('assistant.yes')}
                    onPress={() => void a.decide(true)}
                    loading={a.busy === 'decide'}
                  />
                  <Button
                    title={t('assistant.no')}
                    variant="secondary"
                    onPress={() => void a.decide(false)}
                    disabled={a.busy === 'decide'}
                  />
                </View>
              </Card>
            ) : null}
            {a.notice ? <Note text={a.notice} /> : null}
            <FormError message={a.error} />
          </>
        )}
      </ScrollScreen>
      {a.status?.enabled ? (
        <View style={styles.composer}>
          <View style={styles.flex}>
            <TextField
              label={t('assistant.ask')}
              value={text}
              onChangeText={setText}
              placeholder={t('assistant.placeholder')}
              multiline
              editable={!a.busy && !a.proposal}
            />
          </View>
          <Button
            title={t('assistant.send')}
            onPress={send}
            disabled={!text.trim() || !!a.busy || !!a.proposal}
          />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  flex: { flex: 1 },
  bubble: { padding: space.md, borderRadius: radii.lg, gap: space.xs, maxWidth: '90%' },
  mine: { alignSelf: 'flex-start', backgroundColor: colors.brandSoft },
  theirs: { alignSelf: 'flex-end', backgroundColor: colors.surface },
  proposal: { gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    padding: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
});
