/**
 * The look of the CLI: Rawasi's name in block letters, coloured from the brand's indigo to its
 * teal, and the line under it. Plain text when colour is off (`NO_COLOR`, a pipe, a dumb terminal).
 */

const LETTERS = [
  '██████╗  █████╗ ██╗    ██╗ █████╗ ███████╗██╗',
  '██╔══██╗██╔══██╗██║    ██║██╔══██╗██╔════╝██║',
  '██████╔╝███████║██║ █╗ ██║███████║███████╗██║',
  '██╔══██╗██╔══██║██║███╗██║██╔══██║╚════██║██║',
  '██║  ██║██║  ██║╚███╔███╔╝██║  ██║███████║██║',
  '╚═╝  ╚═╝╚═╝  ╚═╝ ╚══╝╚══╝ ╚═╝  ╚═╝╚══════╝╚═╝',
];

/** The brand's colours, as in `brand/README.md`. */
export const BRAND = {
  indigo: [79, 70, 229],
  violet: [124, 58, 237],
  teal: [20, 184, 166],
} as const satisfies Record<string, readonly [number, number, number]>;

type Rgb = readonly [number, number, number];

const ESC = String.fromCharCode(27);
const fg = ([r, g, b]: Rgb) => `${ESC}[38;2;${r};${g};${b}m`;
const bg = ([r, g, b]: Rgb) => `${ESC}[48;2;${r};${g};${b}m`;
const RESET = `${ESC}[0m`;

/** The colour `t` (0 → 1) of the way along a gradient through `stops`. */
export function gradientAt(stops: readonly Rgb[], t: number): Rgb {
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const a = stops[i]!;
  const b = stops[i + 1]!;
  const f = x - i;
  return [0, 1, 2].map((k) => Math.round(a[k]! + (b[k]! - a[k]!) * f)) as unknown as Rgb;
}

/** Whether to colour the output: a terminal, and nobody asked for none. */
export function colorWanted(
  env: Record<string, string | undefined>,
  isTTY: boolean | undefined,
): boolean {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return false;
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== '0') return true;
  return Boolean(isTTY) && env.TERM !== 'dumb';
}

/** The banner: the name in block letters, then `tagline` in a band. */
export function banner(o: { color: boolean; version?: string; tagline?: string }): string {
  const tagline = o.tagline ?? 'Rawasi :: create :: a whole project, standing firm';
  const band = ` ✦ ${tagline}${o.version ? ` :: v${o.version}` : ''} ✦ `;
  if (!o.color) return ['', ...LETTERS, '', band, ''].join('\n');
  const stops = [BRAND.indigo, BRAND.violet, BRAND.teal];
  const width = LETTERS[0]!.length;
  const lines = LETTERS.map((line, row) =>
    [...line]
      .map((ch, col) =>
        ch === ' ' ? ch : `${fg(gradientAt(stops, (col + row * 1.5) / (width + 8)))}${ch}`,
      )
      .join(''),
  ).map((l) => `${l}${RESET}`);
  return ['', ...lines, '', `${bg(BRAND.indigo)}${fg([255, 255, 255])}${band}${RESET}`, ''].join(
    '\n',
  );
}
