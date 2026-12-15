import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { money } from '@starter/shared';
import type { ColorName } from '@/theme';
import { Text, type AppTextProps } from './Text';

/** An amount in halalas as people read it: 3,500 ر.س. */
export function Money({
  halalas,
  variant = 'body',
  color = 'ink',
  weight = 'semibold',
  display = false,
}: {
  halalas: number | null | undefined;
  variant?: AppTextProps['variant'];
  color?: ColorName;
  weight?: AppTextProps['weight'];
  display?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <Text variant={variant} color={color} weight={weight} display={display} numeric>
        {money(halalas)}
      </Text>
      <Text variant="small" color="muted">
        {t('common.sar')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
});
