/**
 * The app's look: a tinted paper ground, the brand's colour for actions, hairline rules. The
 * colours all come from the project's one (`pnpm brand '#0f766e'`, see `palette.ts`).
 */
export { BRAND, colors } from './colors';
export { accentOf, contrast, paletteCss, paletteOf, type ColorName, type Palette } from './palette';

/** IBM Plex Sans Arabic for text, Readex Pro for titles and figures. */
export const fonts = { sans: 'IBM Plex Sans Arabic', display: 'Readex Pro' } as const;

/** Corners: a field, a card, a sheet; chips and avatars are round. */
export const radii = { sm: 8, md: 10, lg: 14, xl: 20, pill: 999 } as const;

export * from './icons';
