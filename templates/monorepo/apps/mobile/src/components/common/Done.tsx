import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, space } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** The calm "it worked" that replaces a form once it is sent, with what to do next. */
export function Done({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.done} accessibilityLiveRegion="polite">
      <View style={styles.tick}>
        <Icon name="check" color="brand" size={28} strokeWidth={2.4} />
      </View>
      <Text variant="title" display weight="bold" center>
        {title}
      </Text>
      {text ? (
        <Text center color="ink2">
          {text}
        </Text>
      ) : null}
      <View style={styles.actions}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  done: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  tick: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.md },
});
