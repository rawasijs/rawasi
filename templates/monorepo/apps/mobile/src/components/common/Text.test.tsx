import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle } from 'react-native';
import { size } from '@/theme';
import { Text } from './Text';

describe('Text', () => {
  // How tall a line has to be for what each font draws under «ي» to be inside it, measured.
  it.each([
    { font: 'IBM Plex Sans Arabic', display: false, needs: 1.59 },
    { font: 'Readex Pro', display: true, needs: 1.75 },
  ])('keeps the dots of the last line in $font', async ({ display, needs }) => {
    await render(
      <Text display={display} weight="bold">
        حسابي
      </Text>,
    );
    const { style } = screen.getByText('حسابي').props as { style: TextStyle[] };
    expect(StyleSheet.flatten(style)?.lineHeight).toBeGreaterThanOrEqual(size.body * needs);
  });
});
