import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radii, space } from '@/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export function Loading() {
  const { t } = useTranslation();
  return (
    <View style={styles.center} accessibilityLabel={t('common.loading')}>
      <ActivityIndicator color={colors.brand} />
    </View>
  );
}

/** Grey blocks where rows will be: the first load of a list. */
export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View
      style={styles.skeleton}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.bar}>
          <View style={[styles.line, { width: '55%' }]} />
          <View style={[styles.line, styles.thin, { width: '35%' }]} />
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  title,
  text,
  icon = 'info',
  action,
}: {
  title: string;
  text?: string;
  icon?: IconName;
  action?: { title: string; onPress: () => void };
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.badge}>
        <Icon name={icon} color="brand" />
      </View>
      <Text weight="semibold" center>
        {title}
      </Text>
      {text ? (
        <Text variant="small" color="muted" center>
          {text}
        </Text>
      ) : null}
      {action ? <Button title={action.title} onPress={action.onPress} variant="secondary" /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.empty} accessibilityLiveRegion="polite">
      <View style={[styles.badge, styles.badgeDanger]}>
        <Icon name="info" color="danger" />
      </View>
      <Text weight="semibold" center>
        {t('errors.title')}
      </Text>
      <Text variant="small" color="muted" center>
        {message}
      </Text>
      {onRetry ? <Button title={t('common.retry')} onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

/** A form's error from the API, above its button. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.formError} accessibilityLiveRegion="polite">
      <Text variant="small" color="danger">
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { padding: space.xxl, alignItems: 'center' },
  skeleton: { gap: space.md, padding: space.lg },
  bar: { gap: space.sm, paddingVertical: space.sm },
  line: { height: 14, borderRadius: radii.sm, backgroundColor: colors.lineSoft },
  thin: { height: 10 },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xxl },
  badge: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDanger: { backgroundColor: colors.dangerSoft },
  formError: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerLine,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: space.md,
  },
});
