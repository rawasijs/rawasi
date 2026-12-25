import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { accentOf, BRAND, contrast, ICON_PATHS, paletteOf, type Palette } from './index';
import { colorFiles } from './palette';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
// The fonts are the project's to change.
const withoutFonts = (css: string) => css.replace(/--font-[a-z]+:[^;]+;/g, '');

describe('colours', () => {
  it('are the ones `pnpm brand` writes, in the web’s style sheets and the phone’s file alike', () => {
    for (const [file, text] of Object.entries(colorFiles(BRAND)))
      expect(withoutFonts(read(file)), file).toBe(withoutFonts(text));
  });

  // Every hue, with a brand too pale for white words, one almost black, and a grey.
  const brands = ['#1d4ed8', '#0f766e', '#9f1239', '#facc15', '#6ee7b7', '#111827', '#808080'];
  const words = (p: Palette, names: (keyof Palette)[], on: (keyof Palette)[]) =>
    names.flatMap((w) => on.map((o) => ({ pair: `${w} on ${o}`, ratio: contrast(p[w], p[o]) })));

  it.each(brands)('read well whatever the brand (%s), light and dark', (brand) => {
    const { light, dark } = paletteOf(brand);
    for (const p of [light, dark])
      for (const { pair, ratio } of [
        ...words(p, ['ink', 'ink2', 'muted', 'faint'], ['ground', 'surface', 'sunken']),
        ...words(p, ['brand'], ['surface', 'ground', 'brandWash']),
        ...words(p, ['onBrand'], ['brand', 'brandHover']),
        ...words(p, ['navInk', 'navMuted'], ['nav', 'navRaised']),
        ...words(p, ['danger'], ['surface', 'dangerSoft']),
        ...words(p, ['onDanger'], ['danger']),
        ...words(p, ['amber', 'amberInk'], ['amberSoft']),
        ...words(p, ['stone'], ['stoneSoft']),
      ])
        expect(ratio, `${brand}: ${pair}`).toBeGreaterThanOrEqual(4.5);
  });

  it.each([null, '#f7c95f', '#111827', '#ffffff'])(
    'makes an accent (%s) that reads on every ground',
    (accent) => {
      for (const brand of brands) {
        const { light, dark } = paletteOf(brand);
        const { onLight, onDark } = accentOf(accent, light, dark);
        for (const ground of [light.surface, light.ground, light.brandWash])
          expect(contrast(onLight, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(onDark, light.nav)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it('leaves a button the colour chosen, with words that read on it', () => {
    const { light, dark } = paletteOf('#0f766e');
    const yellow = accentOf('#f7c95f', light, dark);
    expect([yellow.fillOnLight, yellow.fillOnDark]).toEqual(['#f7c95f', '#f7c95f']);
    expect(contrast(yellow.wordsOnLight, yellow.fillOnLight)).toBeGreaterThanOrEqual(4.5);
    // One that would not be seen on the ground is not its button either.
    expect(accentOf('#ffffff', light, dark).fillOnLight).not.toBe('#ffffff');
    expect(accentOf(null, light, dark).fillOnLight).toBe(light.brand);
  });

  it.each(['#e85d04', '#d9722e', '#c2703d', '#0ea5a4', '#db5461', '#8a8f98', '#5b8def'])(
    'writes on a button of any colour (%s) in words that read',
    (accent) => {
      for (const brand of brands) {
        const { light, dark } = paletteOf(brand);
        const a = accentOf(accent, light, dark);
        expect(contrast(a.wordsOnLight, a.fillOnLight)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(a.wordsOnDark, a.fillOnDark)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it('keeps the colour given when it reads, and darkens one that does not', () => {
    expect(paletteOf('#0F766E').light.brand).toBe('#0f766e');
    expect(paletteOf('#facc15').light.brand).not.toBe('#facc15');
    expect(() => paletteOf('teal')).toThrow('#0f766e');
  });
});

describe('icons', () => {
  it('are path commands only', () => {
    for (const d of Object.values(ICON_PATHS))
      expect(d).toMatch(/^M[\d\s.,MLHVCSQTAZmlhvcsqtaz-]+$/);
  });
});
