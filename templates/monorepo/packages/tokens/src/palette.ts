/**
 * Every colour of the app, worked out from the brand's one: the fills and washes it needs, the
 * greys tinted by it, the dark menu, and the same again for the dark theme. `pnpm brand '#0f766e'`
 * writes what this answers into `colors.ts` and the two style sheets.
 */

const COLOR_NAMES = [
  'ground',
  'surface',
  'sunken',
  'ink',
  'ink2',
  'muted',
  'faint',
  'line',
  'lineSoft',
  'lineStrong',
  'field',
  'brand',
  'brandHover',
  'brandSoft',
  'brandWash',
  'brandMuted',
  'onBrand',
  'nav',
  'navRaised',
  'navInk',
  'navMuted',
  'amber',
  'amberInk',
  'amberSoft',
  'danger',
  'dangerSoft',
  'dangerLine',
  'dangerMuted',
  'onDanger',
  'stone',
  'stoneSoft',
] as const;

export type ColorName = (typeof COLOR_NAMES)[number];
export type Palette = Record<ColorName, string>;

type Triple = [number, number, number];
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function linearOf(hex: string): Triple {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`Not a colour like #0f766e: ${hex}`);
  return [1, 2, 3].map((i) => toLinear(parseInt(m[i]!, 16) / 255)) as Triple;
}

/** Lightness, chroma and hue (OKLCH): steps that look even, whatever the hue. */
function lchOf(hex: string): Triple {
  const [r, g, b] = linearOf(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(A, B),
    Math.atan2(B, A),
  ];
}

function rgbOf(L: number, C: number, h: number): Triple {
  const A = C * Math.cos(h);
  const B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The colour as hex; one a screen cannot show loses chroma, never its lightness. */
function hex(L: number, C: number, h: number): string {
  let c = C;
  let rgb = rgbOf(L, c, h);
  while (c > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) {
    c = Math.max(0, c - 0.002);
    rgb = rgbOf(L, c, h);
  }
  return `#${rgb
    .map((v) =>
      Math.round(clamp(fromLinear(clamp(v, 1)), 1) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** WCAG contrast between two colours, 1 to 21. Text needs 4.5. */
export function contrast(a: string, b: string): number {
  const light = (x: string) => {
    const [r, g, bl] = linearOf(x);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.6;

/**
 * The light and the dark palettes of a brand colour. A colour too pale for white words on it
 * (a yellow, a mint) is darkened until they read.
 */
export function paletteOf(brand: string): { light: Palette; dark: Palette } {
  const [L0, C, h] = lchOf(brand);
  let L = L0;
  let fill = brand.toLowerCase();
  const wash = hex(0.965, Math.min(C, 0.12) * 0.15, h);
  // Read as a fill under white words, and as words on white and on its own wash.
  while (contrast(fill, '#ffffff') < TEXT || contrast(fill, wash) < TEXT) {
    L -= 0.005;
    fill = hex(L, C, h);
  }
  // A grey brand gives true greys.
  const tint = Math.min(1, C / 0.06);
  const grey = (l: number, c: number) => hex(l, c * tint, h);

  const light: Palette = {
    ground: grey(0.975, 0.004),
    surface: '#ffffff',
    sunken: grey(0.963, 0.006),
    ink: grey(0.22, 0.02),
    ink2: grey(0.33, 0.02),
    muted: grey(0.44, 0.02),
    faint: grey(0.51, 0.02),
    line: grey(0.91, 0.008),
    lineSoft: grey(0.932, 0.007),
    lineStrong: grey(0.87, 0.01),
    field: grey(0.84, 0.012),
    brand: fill,
    brandHover: hex(L - 0.07, C, h),
    brandSoft: hex(0.93, Math.min(C, 0.12) * 0.3, h),
    brandWash: wash,
    brandMuted: hex(0.74, Math.min(C, 0.16) * 0.5, h),
    onBrand: '#ffffff',
    nav: hex(0.24, Math.min(C, 0.07) * 0.65, h),
    navRaised: hex(0.32, Math.min(C, 0.08) * 0.75, h),
    navInk: '#ffffff',
    navMuted: grey(0.83, 0.02),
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
  };
  const dark: Palette = {
    ground: grey(0.19, 0.008),
    surface: grey(0.23, 0.01),
    sunken: grey(0.268, 0.011),
    ink: grey(0.955, 0.006),
    ink2: grey(0.88, 0.008),
    muted: grey(0.78, 0.012),
    faint: grey(0.73, 0.012),
    line: grey(0.33, 0.012),
    lineSoft: grey(0.3, 0.011),
    lineStrong: grey(0.39, 0.013),
    field: grey(0.45, 0.014),
    // Pale in the dark, with dark words on it: it reads as a fill and as a link alike.
    brand: hex(0.8, Math.min(C, 0.13), h),
    brandHover: hex(0.86, Math.min(C, 0.11), h),
    brandSoft: hex(0.33, Math.min(C, 0.1) * 0.5, h),
    brandWash: hex(0.285, Math.min(C, 0.1) * 0.35, h),
    brandMuted: hex(0.52, Math.min(C, 0.12) * 0.5, h),
    onBrand: hex(0.2, Math.min(C, 0.04), h),
    nav: hex(0.16, Math.min(C, 0.07) * 0.3, h),
    navRaised: hex(0.275, Math.min(C, 0.08) * 0.45, h),
    navInk: '#ffffff',
    navMuted: grey(0.8, 0.015),
    amber: '#f4bf74',
    amberInk: '#f9d7a5',
    amberSoft: '#402c12',
    danger: '#ff9d92',
    dangerSoft: '#48201c',
    dangerLine: '#74362f',
    dangerMuted: '#8f5750',
    onDanger: '#3a0d08',
    stone: '#b3bac7',
    stoneSoft: '#30343c',
  };
  return { light, dark };
}

/** The same hue, darkened or lightened until it reads as words on `on`. */
function readable(hexColour: string, on: string): string {
  const [, C, h] = lchOf(hexColour);
  let [L] = lchOf(hexColour);
  const step = contrast(on, '#ffffff') > contrast(on, '#000000') ? 0.01 : -0.01;
  let out = hexColour.toLowerCase();
  while (contrast(out, on) < TEXT && L > 0 && L < 1) {
    L += step;
    out = hex(L, C, h);
  }
  return out;
}

/**
 * The colour for what stands out on the site (the end of a title, a button on a film), as it reads
 * on light grounds and on the dark one. Without one of its own, it is the brand's.
 */
export function accentOf(accent: string | null, light: Palette, dark: Palette) {
  const words = (fill: string) => (contrast(fill, '#ffffff') >= 4.5 ? '#ffffff' : light.nav);
  const onLight = accent ? readable(accent, light.brandWash) : light.brand;
  const onDark = accent ? readable(accent, light.nav) : dark.brand;
  // As a button's ground it stays the colour chosen (a yellow is a yellow), where it can be seen;
  // one that neither white nor dark words read on is darkened until white ones do.
  const reads = accent && ['#ffffff', light.nav].some((w) => contrast(accent, w) >= TEXT);
  const ground = accent && !reads ? readable(accent, '#ffffff') : accent;
  const fill = (on: string, instead: string) =>
    ground && contrast(ground, on) >= 1.35 ? ground.toLowerCase() : instead;
  const fillOnLight = fill(light.surface, onLight);
  const fillOnDark = fill(light.nav, onDark);
  return {
    onLight,
    onDark,
    fillOnLight,
    fillOnDark,
    wordsOnLight: words(fillOnLight),
    wordsOnDark: words(fillOnDark),
  };
}

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/(\d)/, '-$1');
const variables = (p: Palette, indent: string) =>
  COLOR_NAMES.map((n) => `${indent}--color-${kebab(n)}: ${p[n]};`).join('\n');

/** A palette as the CSS variables the styles read: a look chosen while the app runs. */
export const paletteCss = (p: Palette) => variables(p, '');

/** The three files the colours are kept in, as `pnpm brand` writes them. */
export function colorFiles(
  brand: string,
): Record<'src/colors.ts' | 'theme.css' | 'dark.css', string> {
  const { light, dark } = paletteOf(brand);
  return {
    'src/colors.ts': `// Written by \`pnpm brand '#0f766e'\` from the project's colour: not edited by hand.
import type { Palette } from './palette';

/** The project's colour, as it was given. */
export const BRAND = '${brand.toLowerCase()}';

/** The colours the phone app draws with, and the web's light theme (\`theme.css\`). */
export const colors = {
${COLOR_NAMES.map((n) => `  ${n}: '${light[n]}',`).join('\n')}
} as const satisfies Palette;
`,
    'theme.css': `/* The app's look. The colours are written by \`pnpm brand '#0f766e'\`; the fonts are yours. */
@theme {
  --font-sans: 'IBM Plex Sans Arabic', system-ui, sans-serif;
  --font-display: 'Readex Pro', 'IBM Plex Sans Arabic', system-ui, sans-serif;

${variables(light, '  ')}
}
`,
    'dark.css': `/* The web app's dark theme, written by \`pnpm brand '#0f766e'\`: the same names, other values. */
:root[data-theme='dark'] {
  color-scheme: dark;

${variables(dark, '  ')}
}
`,
  };
}
