import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space } from '@/theme';
import { Text } from './Text';

/**
 * A large title and a line under it, with the screen's actions at the end: the top of a tab
 * (tabs have no navigation bar; the title scrolls with the content).
 */
export function ScreenHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.titles}>
        {subtitle ? (
          <Text variant="small" color="muted">
            {subtitle}
          </Text>
        ) : null}
        <Text variant="large" display weight="bold" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

/** The ground of a tab: the top safe area, then the content. */
export function TabScreen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      {children}
    </SafeAreaView>
  );
}

/** A scrolling page with the standard margins (forms, details). */
export function ScrollScreen({ children, ...props }: ScrollViewProps & { children: ReactNode }) {
  return (
    <ScrollView
      {...props}
      style={styles.fill}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

/** A titled group on a page. */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text weight="semibold" display accessibilityRole="header">
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  page: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space.md,
    paddingTop: space.md,
  },
  titles: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', gap: space.xs },
  section: { gap: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
