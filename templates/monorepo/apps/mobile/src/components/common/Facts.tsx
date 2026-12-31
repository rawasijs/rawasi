import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import { space } from '@/theme';
import { Text } from './Text';

/** What is known of something, name by name; what is not known is left out. */
export function Facts({ facts }: { facts: readonly (readonly [string, ReactNode])[] }) {
  return (
    <View style={styles.list}>
      {facts
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([name, value]) => (
          <View key={name} style={styles.row}>
            <Text variant="small" color="muted">
              {name}
            </Text>
            <View style={styles.value}>
              {typeof value === 'string' ? (
                <Text variant="small" weight="medium" start selectable>
                  {value}
                </Text>
              ) : (
                value
              )}
            </View>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.lg, justifyContent: 'space-between' },
  value: { flexShrink: 1, minWidth: 0 },
});
