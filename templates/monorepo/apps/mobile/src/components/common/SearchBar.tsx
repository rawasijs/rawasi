import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, size, space } from '@/theme';
import { IconButton } from './Button';
import { Icon } from './Icon';

/** Search as you type: the API is asked 300 ms after the last key. */
export function SearchBar({
  value,
  onSearch,
  placeholder,
}: {
  value: string;
  onSearch: (text: string) => void;
  placeholder: string;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const change = (next: string) => {
    setText(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch(next.trim()), 300);
  };

  return (
    <View style={styles.box}>
      <Icon name="search" size={18} color="faint" />
      <TextInput
        value={text}
        onChangeText={change}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={styles.input}
      />
      {text ? (
        <IconButton
          icon="close"
          label={t('common.close')}
          onPress={() => change('')}
          color="faint"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.regular,
    fontSize: size.body,
    color: colors.ink,
    paddingVertical: space.sm,
  },
});
