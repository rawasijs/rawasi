import { describe, expect, it } from 'vitest';
import { FSI, isolate, needsIsolation, PDI, textDirection } from '../bidi';

describe('textDirection', () => {
  it('reads the first letter', () => {
    expect(textDirection('فاتورة INV-1')).toBe('rtl');
    expect(textDirection('INV-1 فاتورة')).toBe('ltr');
    expect(textDirection('123 - ٤٥')).toBeNull();
    expect(textDirection('')).toBeNull();
  });
});

describe('isolate', () => {
  it('isolates what Arabic would scramble: Latin, and a leading sign', () => {
    expect(isolate('INV-2026-000001', 'rtl')).toBe(`${FSI}INV-2026-000001${PDI}`);
    expect(isolate('+966 55 123 4567', 'rtl')).toBe(`${FSI}+966 55 123 4567${PDI}`);
    expect(isolate('-250', 'rtl')).toBe(`${FSI}-250${PDI}`);
    expect(isolate('Sara Co', 'rtl')).toBe(`${FSI}Sara Co${PDI}`);
  });
  it('leaves what reads well alone, so an SMS grows by nothing', () => {
    expect(isolate('482913', 'rtl')).toBe('482913');
    expect(isolate('2026-12-19', 'rtl')).toBe('2026-12-19');
    expect(isolate('1,250.00', 'rtl')).toBe('1,250.00');
    expect(isolate('سارة', 'rtl')).toBe('سارة');
  });
  it('never touches a link or an email address: a mark could be read as part of it', () => {
    expect(isolate('https://app.example.com/invite#abc', 'rtl')).toBe(
      'https://app.example.com/invite#abc',
    );
    expect(isolate('sara@example.com', 'rtl')).toBe('sara@example.com');
    expect(isolate('https://example.com/سارة', 'ltr')).toBe('https://example.com/سارة');
  });
  it('isolates Arabic in English', () => {
    expect(isolate('سارة', 'ltr')).toBe(`${FSI}سارة${PDI}`);
    expect(needsIsolation('Sara', 'ltr')).toBe(false);
  });
});
