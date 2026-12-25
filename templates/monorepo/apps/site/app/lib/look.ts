import type { Site } from '@starter/api-types';
import { accentOf, BRAND, colors, fonts, paletteCss, paletteOf } from '@starter/tokens';

export type Look = Site['look'];

/** What the header, the footer and its rows stand on, as the identity chose. */
export const GROUNDS: Record<Look['header']['ground'], string> = {
  light: 'bg-surface border-line',
  dark: 'ground-dark border-transparent',
  brand: 'ground-brand border-transparent',
};

/** Corners: controls (a button, a field), cards, pictures. */
const CORNERS = {
  sharp: ['2px', '3px', '4px'],
  soft: ['10px', '14px', '18px'],
  round: ['999px', '22px', '28px'],
} as const;

/**
 * The identity chosen in the admin as the variables every style reads: its colours worked out from
 * the one chosen (the project's own when none is), its fonts and its corners. Every value is one
 * the API checked (a colour, a font's name from its list), never free text.
 */
export function lookCss(look: Look): string {
  const { light, dark } = paletteOf(look.brand ?? BRAND);
  const accent = accentOf(look.accent, light, dark);
  const [control, card, picture] = CORNERS[look.corners];
  const face = (name: string) => `'${name.replace(/[^A-Za-z0-9 ]/g, '')}'`;
  return [
    ':root{',
    look.brand ? paletteCss(light) : '',
    `--accent-light:${accent.onLight};--accent-dark:${accent.onDark};`,
    `--fill-light:${accent.fillOnLight};--on-fill-light:${accent.wordsOnLight};`,
    `--fill-dark:${accent.fillOnDark};--on-fill-dark:${accent.wordsOnDark};`,
    `--font-sans:${face(look.textFont)},system-ui,sans-serif;`,
    `--font-display:${face(look.displayFont)},${face(look.textFont)},system-ui,sans-serif;`,
    `--radius-control:${control};--radius-card:${card};--radius-picture:${picture};`,
    '}',
  ].join('');
}

/** The style sheet of the look's fonts, from Google Fonts. */
export function fontsHref(look: Pick<Look, 'displayFont' | 'textFont'> | undefined): string {
  const names = new Set([look?.textFont ?? fonts.sans, look?.displayFont ?? fonts.display]);
  const families = [...names].map((n) => `family=${n.replaceAll(' ', '+')}:wght@400;500;600;700`);
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

/** The colour a phone's browser gives its own bar. */
export const themeColor = (look: Look | undefined): string => look?.brand ?? colors.brand;
