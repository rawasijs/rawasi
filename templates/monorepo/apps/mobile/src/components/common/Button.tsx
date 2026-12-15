import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radii, space, type ColorName } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const look: Record<Variant, { bg: string; border: string; text: ColorName }> = {
  primary: { bg: colors.brand, border: colors.brand, text: 'surface' },
  secondary: { bg: colors.surface, border: colors.lineStrong, text: 'ink' },
  danger: { bg: colors.surface, border: colors.dangerLine, text: 'danger' },
  ghost: { bg: 'transparent', border: 'transparent', text: 'brand' },
};

/** A tap target with words (44 pt high at least), busy while its work runs. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const l = look[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: off, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: l.bg, borderColor: l.border },
        pressed && styles.pressed,
        off && styles.off,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[l.text]} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={18} color={l.text} />}
          <Text weight="semibold" color={l.text}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** An icon alone; its label is what a screen reader says. */
export function IconButton({
  icon,
  label,
  onPress,
  color = 'ink',
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: ColorName;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed, style]}
    >
      <Icon name={icon} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pressed: { opacity: 0.75 },
  off: { opacity: 0.5 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
