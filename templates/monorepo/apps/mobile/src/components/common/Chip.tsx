import { StyleSheet, View } from 'react-native';
import type { Tone } from '@starter/shared';
import { colors, radii, type ColorName } from '@/theme';
import { Text } from './Text';

const tones: Record<Tone, { bg: string; fg: ColorName }> = {
  brand: { bg: colors.brandSoft, fg: 'brand' },
  amber: { bg: colors.amberSoft, fg: 'amber' },
  danger: { bg: colors.dangerSoft, fg: 'danger' },
  stone: { bg: colors.stoneSoft, fg: 'stone' },
  plain: { bg: colors.sunken, fg: 'muted' },
};

/** A status in words, on its colour (the colour never says it alone). */
export function Chip({ label, tone = 'plain' }: { label: string; tone?: Tone }) {
  const t = tones[tone];
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      <Text variant="caption" weight="semibold" color={t.fg}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
});
