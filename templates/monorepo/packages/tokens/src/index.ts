/**
 * The app's look: a cool paper ground, deep blue for actions, hairline rules. Change the brand
 * here and in `theme.css` (the web app's copy of the same values); `tokens.test.ts` keeps the two
 * the same.
 */
export const colors = {
  ground: '#f4f6f9',
  surface: '#ffffff',
  sunken: '#f7f8fb',
  ink: '#141b2b',
  ink2: '#2b3447',
  muted: '#4b5568',
  faint: '#636d80',
  line: '#e0e4eb',
  lineSoft: '#e8ebf1',
  lineStrong: '#d3d8e1',
  field: '#c9cfda',
  brand: '#1d4ed8',
  brandHover: '#1e40af',
  brandSoft: '#e3eafc',
  brandWash: '#eff3fe',
  brandMuted: '#93a6dc',
  amber: '#8a4305',
  amberInk: '#6b3504',
  amberSoft: '#fdf1de',
  danger: '#b42318',
  dangerSoft: '#fdecea',
  dangerLine: '#f0c9c4',
  dangerMuted: '#dc9b93',
  stone: '#5b6372',
  stoneSoft: '#eef0f4',
} as const;

export type ColorName = keyof typeof colors;

/** IBM Plex Sans Arabic for text, Readex Pro for titles and figures. */
export const fonts = { sans: 'IBM Plex Sans Arabic', display: 'Readex Pro' } as const;

/** Corners: a field, a card, a sheet; chips and avatars are round. */
export const radii = { sm: 8, md: 10, lg: 14, xl: 20, pill: 999 } as const;

export * from './icons';
