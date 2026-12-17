import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme';
import { Icon } from './Icon';

/**
 * A row of a list that opens something: its content, then a chevron pointing the RTL way. A row
 * that is one choice among others (no chevron) says whether it is the one chosen (`selected`).
 */
export function ListRow({
  children,
  onPress,
  accessibilityLabel,
  chevron = true,
  selected,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  chevron?: boolean;
  selected?: boolean;
}) {
  const body = (
    <>
      <View style={styles.content}>{children}</View>
      {onPress && chevron ? <Icon name="forward" size={18} color="faint" /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** The hairline between rows. */
export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    minHeight: 56,
  },
  pressed: { backgroundColor: colors.sunken },
  content: { flex: 1, minWidth: 0, gap: 2 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginStart: space.lg,
  },
});
