import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, size, space } from '@/theme';
import { Text } from './Text';

/** A label, the control, then a hint or the error under it. */
export function FieldFrame({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.frame}>
      <Text variant="small" weight="medium" color="ink2">
        {label}
      </Text>
      {children}
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="faint">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  error?: string;
  /** Text after the input, inside it (ر.س). */
  suffix?: string;
  /** A control at the end of the box (show the password). */
  trailing?: ReactNode;
}

/** A labelled text box; numbers and codes are typed left to right inside it. */
export function TextField({ label, hint, error, suffix, trailing, ...input }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <FieldFrame label={label} hint={hint} error={error}>
      <View
        style={[
          styles.box,
          focused && styles.focused,
          error ? styles.invalid : null,
          input.editable === false && styles.readOnly,
        ]}
      >
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={colors.faint}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.input, input.multiline && styles.multiline]}
        />
        {suffix ? (
          <Text variant="small" color="muted">
            {suffix}
          </Text>
        ) : null}
        {trailing}
      </View>
    </FieldFrame>
  );
}

/** An amount in riyals: Arabic or Latin digits, commas allowed (read with `parseSar`). */
export function MoneyField(props: Omit<TextFieldProps, 'keyboardType' | 'suffix'>) {
  const { t } = useTranslation();
  return (
    <TextField keyboardType="decimal-pad" inputMode="decimal" suffix={t('common.sar')} {...props} />
  );
}

const styles = StyleSheet.create({
  frame: { gap: 6 },
  box: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  focused: { borderColor: colors.brand },
  invalid: { borderColor: colors.danger },
  readOnly: { backgroundColor: colors.sunken },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.regular,
    fontSize: size.body,
    color: colors.ink,
    paddingVertical: space.sm,
  },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
});
