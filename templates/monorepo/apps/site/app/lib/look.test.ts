import { colors } from '@starter/tokens';
import { describe, expect, it } from 'vitest';
import { look } from '../test/site';
import { fontsHref, lookCss } from './look';

describe('lookCss', () => {
  it('leaves the project’s own colours until one is chosen, then works them all out from it', () => {
    expect(lookCss(look)).not.toContain('--color-ground');
    expect(lookCss(look)).toContain(`--accent-light:${colors.brand}`);
    const css = lookCss({ ...look, brand: '#0f766e', corners: 'round' });
    expect(css).toContain('--color-brand: #0f766e');
    expect(css).toContain('--radius-control:999px');
  });

  it('writes nothing that could end the style it is in', () => {
    const textFont = "x'}</style><script>" as typeof look.textFont;
    expect(lookCss({ ...look, textFont })).not.toMatch(/[<>]/);
  });
});

describe('fontsHref', () => {
  it('asks for each face once', () => {
    const href = fontsHref({ displayFont: 'Cairo', textFont: 'Cairo' });
    expect(href.match(/family=/g)).toHaveLength(1);
    expect(fontsHref(look)).toContain('family=IBM+Plex+Sans+Arabic:');
  });
});
