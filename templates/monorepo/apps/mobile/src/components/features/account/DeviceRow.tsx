import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { DeviceSession } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { Button, Chip, Icon, ListRow, Text } from '@/components/common';
import { colors, radii, space } from '@/theme';

/** A signed-in device: what it called itself, when it was last used, and a way to sign it out. */
export function DeviceRow({
  session,
  name,
  ending,
  onEnd,
}: {
  session: DeviceSession;
  name: string;
  ending: boolean;
  /** Absent for this device: signing out here is the «المزيد» tab's. */
  onEnd?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ListRow>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name="device" color="muted" />
        </View>
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={1} start>
            {name}
          </Text>
          {session.current ? <Chip tone="brand" label={t('account.sessions.current')} /> : null}
          <Text variant="caption" color="faint" start>
            {t('account.sessions.lastUsed', { when: ago(session.lastUsedAt) })}
          </Text>
          <Text variant="caption" color="faint" start>
            {t('account.sessions.signedIn', { date: instantDate(session.createdAt) })}
          </Text>
        </View>
        {onEnd ? (
          <Button
            title={t('account.sessions.end')}
            variant="secondary"
            onPress={onEnd}
            loading={ending}
            accessibilityLabel={t('account.sessions.endLabel', { device: name })}
          />
        ) : null}
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.sunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, minWidth: 0, gap: 2 },
});
