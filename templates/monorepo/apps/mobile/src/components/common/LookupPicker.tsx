import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Page } from '@starter/api-types';
import { colors, radii, space } from '@/theme';
import { errorMessage } from '@/utils/errors';
import { FieldFrame } from './Field';
import { Icon } from './Icon';
import { Divider } from './ListRow';
import { SearchBar } from './SearchBar';
import { Sheet } from './Sheet';
import { Text } from './Text';

export interface LookupOption {
  id: string;
  label: string;
  secondary?: string;
}

/**
 * Picks one record from an API lookup (15 at a time): search as you type, more as you scroll.
 * The field shows the chosen label; the list lives in a sheet.
 */
export function LookupPicker<T>({
  label,
  placeholder,
  searchPlaceholder,
  value,
  onChange,
  load,
  toOption,
  error,
}: {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  value: LookupOption | null;
  onChange: (option: LookupOption, row: T) => void;
  load: (search: string, page: number) => Promise<Page<T>>;
  toOption: (row: T) => LookupOption;
  error?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (q: string, p: number) => {
      setBusy(true);
      setFailure(null);
      try {
        const res = await load(q, p);
        setRows((prev) => (p === 1 ? res.data : [...prev, ...res.data]));
        setPage(res.meta.page);
        setPages(res.meta.totalPages);
      } catch (e) {
        setFailure(errorMessage(e));
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  return (
    <FieldFrame label={label} error={error}>
      <Pressable
        onPress={() => {
          setOpen(true);
          void fetchPage(search, 1);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value?.label ?? placeholder}`}
        style={({ pressed }) => [
          styles.box,
          error ? styles.invalid : null,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.value}>
          <Text color={value ? 'ink' : 'faint'} numberOfLines={1} start>
            {value?.label ?? placeholder}
          </Text>
          {value?.secondary ? (
            <Text variant="caption" color="muted" numberOfLines={1} start>
              {value.secondary}
            </Text>
          ) : null}
        </View>
        <Icon name="down" size={18} color="faint" />
      </Pressable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <SearchBar
          value={search}
          onSearch={(q) => {
            setSearch(q);
            void fetchPage(q, 1);
          }}
          placeholder={searchPlaceholder}
        />
        <FlatList
          data={rows}
          keyExtractor={(r) => toOption(r).id}
          style={styles.list}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={Divider}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!busy && page < pages) void fetchPage(search, page + 1);
          }}
          renderItem={({ item }) => {
            const o = toOption(item);
            const on = o.id === value?.id;
            return (
              <Pressable
                onPress={() => {
                  onChange(o, item);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.option, (pressed || on) && styles.optionOn]}
              >
                <View style={styles.value}>
                  <Text weight={on ? 'semibold' : 'regular'} start>
                    {o.label}
                  </Text>
                  {o.secondary ? (
                    <Text variant="caption" color="muted" start>
                      {o.secondary}
                    </Text>
                  ) : null}
                </View>
                {on ? <Icon name="check" size={18} color="brand" /> : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            busy ? undefined : (
              <Text variant="small" color="muted" style={styles.note}>
                {failure ?? t('common.noResults')}
              </Text>
            )
          }
          ListFooterComponent={busy ? <ActivityIndicator color={colors.brand} /> : undefined}
        />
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
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  invalid: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.sunken },
  value: { flex: 1, minWidth: 0 },
  list: { maxHeight: 420 },
  option: {
    minHeight: 52,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radii.sm,
  },
  optionOn: { backgroundColor: colors.brandWash },
  note: { padding: space.md, textAlign: 'center' },
});
