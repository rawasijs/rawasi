import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon, Text } from '@/components/common';
import { colors, radii, space } from '@/theme';

/** The mark and the name, as on the web app and the icon. */
export function Brand() {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <View style={styles.mark}>
        <Icon name="logo" color="surface" size={26} strokeWidth={2.1} />
      </View>
      <Text variant="title" display weight="bold">
        {t('app.name')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  mark: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
