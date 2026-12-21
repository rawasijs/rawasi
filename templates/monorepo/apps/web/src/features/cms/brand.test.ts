import { afterEach, describe, expect, it } from 'vitest';
import { startBrand, wearColour } from './brand';

const css = () => document.getElementById('brand')?.textContent ?? '';

describe('the admin’s colour', () => {
  afterEach(() => {
    wearColour(null);
    localStorage.clear();
  });

  it('is worked out from one, light and dark, and taken off again', () => {
    wearColour('#0f766e');
    expect(css()).toContain('html:root{--color-ground');
    expect(css()).toContain('--color-brand: #0f766e');
    expect(css()).toContain("html:root[data-theme='dark']{");
    wearColour(null);
    expect(document.getElementById('brand')).toBeNull();
  });

  it('is the last visit’s before the app draws, and only ever a colour', () => {
    localStorage.setItem('app.brand', JSON.stringify({ colour: '#b91c1c' }));
    startBrand();
    expect(css()).toContain('--color-brand: #b91c1c');
    wearColour('red}</style>');
    expect(css()).toBe('');
  });
});
