import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colors, ICON_PATHS } from './index';

const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');
const camel = (k: string) => k.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

describe('tokens', () => {
  it('gives the web (theme.css) and the phone (colors) the same colours', () => {
    const fromCss = Object.fromEntries(
      [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [
        camel(m[1]!),
        m[2],
      ]),
    );
    expect(fromCss).toEqual(colors);
  });

  it('draws every icon with path commands only', () => {
    for (const d of Object.values(ICON_PATHS))
      expect(d).toMatch(/^M[\d\s.,MLHVCSQTAZmlhvcsqtaz-]+$/);
  });
});
