import { describe, expect, it } from 'vitest';
import { formatNationalAddress, validateNationalAddress } from '../address';
import { contactMatchKeys, normalizeEmail } from '../contact';
import { percentChange, previousPeriod, resolvePeriod } from '../periods';

describe('national address', () => {
  const ok = {
    buildingNumber: '2929',
    street: 'طريق الملك فهد',
    district: 'العليا',
    city: 'الرياض',
    postalCode: '12211',
    additionalNumber: '7788',
    shortAddress: 'rrrd 2929',
  };
  it('accepts a valid address and formats it', () => {
    expect(validateNationalAddress(ok)).toEqual({});
    expect(formatNationalAddress(ok)).toEqual([
      '2929 طريق الملك فهد',
      'العليا',
      'الرياض 12211 - 7788',
    ]);
  });
  it('names each problem', () => {
    expect(
      validateNationalAddress({
        buildingNumber: '29',
        postalCode: 'abc',
        shortAddress: 'XX1',
        city: ' ',
      }),
    ).toEqual({
      buildingNumber: 'must be 4 digits',
      postalCode: 'must be 5 digits',
      shortAddress: 'must be 4 letters and 4 digits',
      street: 'required',
      district: 'required',
      city: 'required',
    });
  });
});

describe('periods', () => {
  const now = new Date('2026-12-14T22:30:00Z'); // 15 Dec in Riyadh
  it('resolves presets in Riyadh time', () => {
    expect(resolvePeriod('today', now)).toEqual({ from: '2026-12-15', to: '2026-12-16' });
    expect(resolvePeriod('last7', now)).toEqual({ from: '2026-12-09', to: '2026-12-16' });
    expect(resolvePeriod('lastMonth', now)).toEqual({ from: '2026-11-01', to: '2026-12-01' });
    expect(resolvePeriod('thisQuarter', now)).toEqual({ from: '2026-10-01', to: '2027-01-01' });
    expect(resolvePeriod('lastYear', now)).toEqual({ from: '2025-01-01', to: '2026-01-01' });
  });
  it('gives the previous period of the same length', () => {
    expect(previousPeriod({ from: '2026-12-09', to: '2026-12-16' })).toEqual({
      from: '2026-12-02',
      to: '2026-12-09',
    });
    expect(previousPeriod({ from: '2026-03-01', to: '2026-04-01' })).toEqual({
      from: '2026-02-01',
      to: '2026-03-01',
    });
  });
  it('computes change and avoids dividing by zero', () => {
    expect(percentChange(125, 100)).toBe(0.25);
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(0, 0)).toBe(0);
  });
});

describe('contacts', () => {
  it('normalizes emails', () => {
    expect(normalizeEmail('  Sara@Example.COM ')).toBe('sara@example.com');
    expect(normalizeEmail('nope')).toBeNull();
  });
  it('matches the same person written differently', () => {
    const a = contactMatchKeys({
      phone: '0551234567',
      email: 'Sara@x.com',
      name: 'سارة أحمد',
      city: 'الرياض',
    });
    const b = contactMatchKeys({
      phone: '+966 55 123 4567',
      email: 'sara@x.com',
      name: 'ساره احمد',
      city: 'الرياض',
    });
    expect(a).toEqual(b);
  });
});
