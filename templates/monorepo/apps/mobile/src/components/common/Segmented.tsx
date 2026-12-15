import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radii, space } from '@/theme';
import { Text } from './Text';

/** One of a few views of a list (tabs), scrolling sideways when they do not fit. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
  label: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={label}
      accessibilityRole="tablist"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [
              styles.chip,
              on && styles.on,
              pressed && !on && styles.pressed,
            ]}
          >
            <Text
              variant="small"
              weight={on ? 'semibold' : 'medium'}
              color={on ? 'surface' : 'ink2'}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** One choice of a few, wrapping onto lines (payment methods, unit kinds). */
export function ChoiceChips<V extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: V; label: string }[];
  value: V | null;
  onChange: (value: V) => void;
}) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={({ pressed }) => [
              styles.choice,
              on && styles.choiceOn,
              pressed && styles.pressed,
            ]}
          >
            <Text variant="small" weight={on ? 'semibold' : 'regular'} color={on ? 'brand' : 'ink'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingVertical: 2 },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.brand, borderColor: colors.brand },
  pressed: { backgroundColor: colors.sunken },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  choiceOn: { borderColor: colors.brand, backgroundColor: colors.brandWash },
});
