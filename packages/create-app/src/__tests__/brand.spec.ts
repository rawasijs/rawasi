import { describe, expect, it } from 'vitest';
import { banner, BRAND, colorWanted, gradientAt } from '../brand';

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

describe('banner', () => {
  it('spells RAWASI in block letters, the band under it, plain without colour', () => {
    const plain = banner({ color: false, version: '1.2.3' });
    expect(plain).not.toMatch(ANSI);
    const lines = plain.split('\n').filter(Boolean);
    expect(lines).toHaveLength(7);
    expect(new Set(lines.slice(0, 6).map((l) => l.length)).size).toBe(1);
    expect(lines[6]).toContain('v1.2.3');
  });

  it('colours each letter from indigo to teal, the same text under the colour', () => {
    const colored = banner({ color: true, tagline: 'hello' });
    expect(colored).toMatch(ANSI);
    expect(colored).toContain('38;2;79;70;229');
    expect(colored.replace(ANSI, '')).toBe(banner({ color: false, tagline: 'hello' }));
  });
});

describe('gradientAt', () => {
  it('runs through its stops, held at the ends', () => {
    const stops = [BRAND.indigo, BRAND.violet, BRAND.teal];
    expect(gradientAt(stops, 0)).toEqual(BRAND.indigo);
    expect(gradientAt(stops, 0.5)).toEqual(BRAND.violet);
    expect(gradientAt(stops, 1)).toEqual(BRAND.teal);
    expect(gradientAt(stops, 7)).toEqual(BRAND.teal);
    expect(
      gradientAt(
        [
          [0, 0, 0],
          [100, 200, 50],
        ],
        0.5,
      ),
    ).toEqual([50, 100, 25]);
  });
});

describe('colorWanted', () => {
  it('colours a terminal unless NO_COLOR, a pipe only with FORCE_COLOR', () => {
    expect(colorWanted({}, true)).toBe(true);
    expect(colorWanted({}, false)).toBe(false);
    expect(colorWanted({ NO_COLOR: '1' }, true)).toBe(false);
    expect(colorWanted({ TERM: 'dumb' }, true)).toBe(false);
    expect(colorWanted({ FORCE_COLOR: '1' }, false)).toBe(true);
    expect(colorWanted({ FORCE_COLOR: '0' }, false)).toBe(false);
  });
});
