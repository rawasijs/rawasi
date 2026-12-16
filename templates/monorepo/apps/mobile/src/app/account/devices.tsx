import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, FormError, PagedList, Text } from '@/components/common';
import { DeviceRow } from '@/components/features/account/DeviceRow';
import { useDevicesData } from '@/hooks/useDevicesData';
import { colors, space } from '@/theme';

export default function DevicesScreen() {
  const { t } = useTranslation();
  const d = useDevicesData();
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: t('account.sessions.title') }} />
      <PagedList
        items={d.items}
        status={d.status}
        error={d.error}
        total={d.total}
        keyOf={(s) => s.id}
        renderItem={(s) => (
          <DeviceRow
            session={s}
            name={d.name(s)}
            ending={d.ending === s.id}
            onEnd={s.current ? undefined : () => d.end(s)}
          />
        )}
        header={
          <View style={styles.header}>
            <Text color="muted">{t('account.sessions.subtitle')}</Text>
            <FormError message={d.failure} />
            {d.total > 1 ? (
              <Button
                title={t('account.sessions.endOthers')}
                variant="secondary"
                onPress={d.endOthers}
                loading={d.ending === 'others'}
              />
            ) : null}
          </View>
        }
        empty={{ title: t('common.empty') }}
        onRefresh={() => void d.refresh()}
        onMore={() => void d.loadMore()}
        onRetry={() => void d.retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  header: { gap: space.md },
});
