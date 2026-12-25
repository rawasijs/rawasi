import { describe, expect, it } from 'vitest';
import { fromLocalInput, isCivilDate, parseWhole, pickLabel, toLocalInput } from './form';

describe('form helpers', () => {
  it('reads whole numbers typed with any digits', () => {
    expect(parseWhole(' 42 ')).toBe(42);
    expect(parseWhole('٤٢')).toBe(42);
    expect(parseWhole('-3')).toBe(-3);
    // Pasted as another program shows it.
    expect(parseWhole('1,048,575')).toBe(1_048_575);
    expect(parseWhole('٣٦٬٦٤٢')).toBe(36_642);
    // Not a thousand of anything: a fraction, by who writes it so.
    expect(parseWhole('4,5')).toBeNull();
    expect(parseWhole('36,64')).toBeNull();
    expect(parseWhole('4.5')).toBeNull();
    expect(parseWhole('')).toBeNull();
  });

  it('takes only civil dates that exist', () => {
    expect(isCivilDate('2026-02-28')).toBe(true);
    expect(isCivilDate('2026-02-30')).toBe(false);
    expect(isCivilDate('28/02/2026')).toBe(false);
  });

  it('turns an instant into a date-and-time input and back', () => {
    const iso = '2026-01-15T09:00:00.000Z';
    expect(toLocalInput(iso)).toMatch(/^2026-01-15T\d{2}:00$/);
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput(null)).toBe('');
    expect(fromLocalInput('tomorrow')).toBeNull();
  });

  it('names a picker row by the property its route uses', () => {
    expect(pickLabel({ id: 'r1', label: 'نواف' }, 'label')).toBe('نواف');
    expect(pickLabel({ id: 'r1', name: 'سارة' }, 'name')).toBe('سارة');
    expect(pickLabel({ id: 'r1', label: 3 }, 'label')).toBe('');
  });
});
