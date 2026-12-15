import { Platform, StyleSheet, Switch, View } from 'react-native';
import { initialsOf } from '@starter/shared';
import { colors, radii, space } from '@/theme';
import { Text } from './Text';

/** Two letters for a person. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size }]}>
      <Text weight="semibold" color="brand" variant={size > 44 ? 'lead' : 'small'}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

/** A yes/no with its words. */
export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggle}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.brand, false: colors.lineStrong }}
        thumbColor={colors.surface}
        activeThumbColor={Platform.OS === 'web' ? colors.surface : undefined}
      />
    </View>
  );
}

/** A plain note on the ground: what a choice will do. */
export function Note({ text, tone = 'plain' }: { text: string; tone?: 'plain' | 'warning' }) {
  return (
    <View style={[styles.note, tone === 'warning' && styles.warning]}>
      <Text variant="small" color={tone === 'warning' ? 'amberInk' : 'ink2'}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    borderRadius: radii.pill,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  toggleLabel: { flex: 1 },
  note: { backgroundColor: colors.sunken, borderRadius: radii.md, padding: space.md },
  warning: { backgroundColor: colors.amberSoft },
});
