import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Card, FormError, ScrollScreen, Skeleton, Text, Toggle } from '@/components/common';
import { useNotificationPreferences } from '@/hooks/useNotificationsData';
import { space } from '@/theme';

/** The notifications I may turn off, each channel on its own. */
export default function NotificationPreferencesScreen() {
  const { t } = useTranslation();
  const p = useNotificationPreferences();
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('mobile.notifications.preferences') }} />
      <Text color="muted">{t('notifications.preferencesHint')}</Text>
      <FormError message={p.error} />
      {!p.preferences ? (
        p.error ? null : (
          <Skeleton rows={3} />
        )
      ) : p.preferences.length === 0 ? (
        <Text color="muted">{t('notifications.noPreferences')}</Text>
      ) : (
        p.preferences.map((pref) => (
          <Card key={pref.key} style={styles.card}>
            <Text weight="semibold" start>
              {pref.labelAr}
            </Text>
            <View>
              {pref.channels.map((c) => (
                <Toggle
                  key={c.channel}
                  label={t(`notifications.channels.${c.channel}`)}
                  value={c.enabled}
                  onChange={(on) => void p.set(pref.key, c.channel, on)}
                />
              ))}
            </View>
          </Card>
        ))
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm } });
