import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { addCivilMonths } from '@rawasi/shared';
import { civilDate, LOCALE, today } from '@starter/shared';
import { colors, radii, space } from '@/theme';
import { monthGrid } from '@/utils/calendar';
import { IconButton } from './Button';
import { FieldFrame } from './Field';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { Text } from './Text';

const weekdayNames = (() => {
  const f = new Intl.DateTimeFormat(`${LOCALE}-SA-u-nu-latn`, {
    weekday: 'narrow',
    timeZone: 'UTC',
  });
  // 2026-01-04 is a Sunday.
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2026, 0, 4 + i))));
})();

const monthTitle = (month: string) =>
  new Intl.DateTimeFormat(`${LOCALE}-SA-u-ca-gregory-nu-latn`, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month.slice(0, 7)}-01T12:00:00Z`));

/** A civil date (YYYY-MM-DD) picked on a month calendar that works the same on every platform. */
export function DateField({
  label,
  value,
  onChange,
  hint,
  error,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (date: string) => void;
  hint?: string;
  error?: string;
  min?: string;
  max?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value || today());
  const weeks = useMemo(() => monthGrid(month), [month]);
  const now = today();
  const allowed = (d: string) => (!min || d >= min) && (!max || d <= max);

  return (
    <FieldFrame label={label} hint={hint} error={error}>
      <Pressable
        onPress={() => {
          setMonth(value || now);
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${civilDate(value)}`}
        style={({ pressed }) => [
          styles.box,
          error ? styles.invalid : null,
          pressed && styles.pressed,
        ]}
      >
        <Text>{value ? civilDate(value) : t('mobile.date.pick')}</Text>
        <Icon name="calendar" size={20} color="muted" />
      </Pressable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={styles.monthBar}>
          <IconButton
            icon="back"
            label={t('mobile.date.previousMonth')}
            onPress={() => setMonth(addCivilMonths(`${month.slice(0, 7)}-01`, -1))}
          />
          <Text weight="semibold">{monthTitle(month)}</Text>
          <IconButton
            icon="forward"
            label={t('mobile.date.nextMonth')}
            onPress={() => setMonth(addCivilMonths(`${month.slice(0, 7)}-01`, 1))}
          />
        </View>
        <View style={styles.week}>
          {weekdayNames.map((n, i) => (
            <Text key={i} variant="caption" color="faint" center style={styles.cell}>
              {n}
            </Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((d, i) =>
              d ? (
                <Pressable
                  key={d}
                  disabled={!allowed(d)}
                  onPress={() => {
                    onChange(d);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={civilDate(d)}
                  accessibilityState={{ selected: d === value, disabled: !allowed(d) }}
                  style={[
                    styles.cell,
                    styles.day,
                    d === now && styles.today,
                    d === value && styles.selected,
                    !allowed(d) && styles.off,
                  ]}
                >
                  <Text
                    numeric
                    color={d === value ? 'surface' : 'ink'}
                    weight={d === now ? 'semibold' : 'regular'}
                  >
                    {String(Number(d.slice(8)))}
                  </Text>
                </Pressable>
              ) : (
                <View key={`blank-${i}`} style={styles.cell} />
              ),
            )}
          </View>
        ))}
      </Sheet>
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  invalid: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.sunken },
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  day: { height: 44, borderRadius: radii.pill },
  today: { borderWidth: 1, borderColor: colors.brandMuted },
  selected: { backgroundColor: colors.brand },
  off: { opacity: 0.3 },
});
