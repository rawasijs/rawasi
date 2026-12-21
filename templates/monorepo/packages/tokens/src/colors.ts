// Written by `pnpm brand '#0f766e'` from the project's colour: not edited by hand.
import type { Palette } from './palette';

/** The project's colour, as it was given. */
export const BRAND = '#1d4ed8';

/** The colours the phone app draws with, and the web's light theme (`theme.css`). */
export const colors = {
  ground: '#f5f7f9',
  surface: '#ffffff',
  sunken: '#f1f3f7',
  ink: '#161b24',
  ink2: '#303540',
  muted: '#4d535e',
  faint: '#606672',
  line: '#dfe1e7',
  lineSoft: '#e6e8ed',
  lineStrong: '#d1d4db',
  field: '#c7cbd3',
  brand: '#1d4ed8',
  brandHover: '#0b36c0',
  brandSoft: '#dde8fe',
  brandWash: '#eef4ff',
  brandMuted: '#92abde',
  onBrand: '#ffffff',
  nav: '#141f35',
  navRaised: '#233251',
  navInk: '#ffffff',
  navMuted: '#c1c7d5',
  amber: '#8a4305',
  amberInk: '#6b3504',
  amberSoft: '#fdf1de',
  danger: '#b42318',
  dangerSoft: '#fdecea',
  dangerLine: '#f0c9c4',
  dangerMuted: '#dc9b93',
  onDanger: '#ffffff',
  stone: '#5b6372',
  stoneSoft: '#eef0f4',
} as const satisfies Palette;
