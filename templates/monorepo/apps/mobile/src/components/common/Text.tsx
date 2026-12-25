import { Text as RNText, StyleSheet, type TextProps, type TextStyle } from 'react-native';
import { colors, fonts, size as sizes, type ColorName, type FontName } from '@/theme';

type Variant = keyof typeof sizes;

export interface AppTextProps extends TextProps {
  variant?: Variant;
  weight?: Extract<FontName, 'regular' | 'medium' | 'semibold' | 'bold'>;
  /** Readex Pro, for titles and big figures. */
  display?: boolean;
  color?: ColorName;
  /** Figures that line up in columns. */
  numeric?: boolean;
  center?: boolean;
  /**
   * Sits at the start of its column, as wide as its words: a phone or a document number (Latin
   * only) would otherwise line up left, by its own direction, in a right-to-left screen.
   */
  start?: boolean;
}

/**
 * A phone cuts a text at its box, and the dots under «ي» hang low: a line holds them, taller for
 * Readex Pro, whose letters go lower still.
 */
const lineHeight = (fontSize: number, display: boolean) =>
  Math.ceil(fontSize * (display ? 1.8 : 1.6));

/** Every word on screen goes through here: the app's fonts, sizes and colours, right to left. */
export function Text({
  variant = 'body',
  weight = 'regular',
  display = false,
  color = 'ink',
  numeric = false,
  center = false,
  start = false,
  style,
  ...props
}: AppTextProps) {
  const fontSize = sizes[variant];
  const family = display ? (weight === 'bold' ? fonts.displayBold : fonts.display) : fonts[weight];
  const own: TextStyle = {
    fontFamily: family,
    fontSize,
    lineHeight: lineHeight(fontSize, display),
    color: colors[color],
  };
  return (
    <RNText
      {...props}
      style={[
        own,
        numeric && styles.numeric,
        center && styles.center,
        start && styles.start,
        style,
      ]}
      maxFontSizeMultiplier={1.6}
    />
  );
}

const styles = StyleSheet.create({
  numeric: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  start: { alignSelf: 'flex-start' },
});
