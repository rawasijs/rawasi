import { describe, expect, it } from 'vitest';
import { formatSaudiIban, isSaudiIban, normalizeSaudiIban } from '../iban';
import { isSaudiId, normalizeSaudiId, saudiIdKind } from '../national-id';

// Made-up numbers whose check digits hold (checked separately, in Python). Never a real person's.
const CITIZEN = '1012345672';
const RESIDENT = '2456789011';

describe('Saudi national ID and Iqama', () => {
  it.each([
    [CITIZEN, CITIZEN],
    ['1087654321', '1087654321'],
    [RESIDENT, RESIDENT],
    ['١٠١٢٣٤٥٦٧٢', CITIZEN],
    [' 1012 345 672 ', CITIZEN],
    ['1012-345-672', CITIZEN],
  ])('reads %s', (typed, id) => {
    expect(normalizeSaudiId(typed)).toBe(id);
    expect(isSaudiId(typed)).toBe(true);
  });

  it.each([
    ['1012345673', 'a wrong check digit'],
    ['3012345678', 'a first digit other than 1 or 2'],
    ['101234567', 'nine digits'],
    ['10123456720', 'eleven digits'],
    ['10123A5672', 'a letter'],
    ['', 'nothing'],
  ])('refuses %s (%s)', (typed) => {
    expect(normalizeSaudiId(typed)).toBeNull();
    expect(isSaudiId(typed)).toBe(false);
  });

  it('refuses null and undefined', () => {
    expect(isSaudiId(null)).toBe(false);
    expect(normalizeSaudiId(undefined)).toBeNull();
  });

  it('tells a citizen from a resident', () => {
    expect(saudiIdKind(CITIZEN)).toBe('citizen');
    expect(saudiIdKind(RESIDENT)).toBe('resident');
    expect(saudiIdKind('1012345673')).toBeNull();
    expect(isSaudiId(CITIZEN, 'citizen')).toBe(true);
    expect(isSaudiId(CITIZEN, 'resident')).toBe(false);
    expect(isSaudiId(RESIDENT, 'resident')).toBe(true);
  });
});

describe('Saudi IBAN', () => {
  it.each([
    ['SA0380000000608010167519', 'SA0380000000608010167519'],
    ['sa03 8000 0000 6080 1016 7519', 'SA0380000000608010167519'],
    ['SA03-8000-0000-6080-1016-7519', 'SA0380000000608010167519'],
    ['SA٠٣٨٠٠٠٠٠٠٠٦٠٨٠١٠١٦٧٥١٩', 'SA0380000000608010167519'],
    ['SA332000000ABC1234567890', 'SA332000000ABC1234567890'],
  ])('reads %s', (typed, iban) => {
    expect(normalizeSaudiIban(typed)).toBe(iban);
    expect(isSaudiIban(typed)).toBe(true);
  });

  it.each([
    ['SA0480000000608010167519', 'wrong check digits'],
    ['SA038000000060801016751', '23 characters'],
    ['AE070331234567890123456', 'another country'],
    ['SA03AB000000608010167519', 'letters in the bank code'],
    ['', 'nothing'],
  ])('refuses %s (%s)', (typed) => {
    expect(normalizeSaudiIban(typed)).toBeNull();
    expect(isSaudiIban(typed)).toBe(false);
  });

  it('refuses null and undefined', () => {
    expect(isSaudiIban(null)).toBe(false);
    expect(normalizeSaudiIban(undefined)).toBeNull();
  });

  it('prints an IBAN in groups of four, and anything else as it is', () => {
    expect(formatSaudiIban('sa0380000000608010167519')).toBe('SA03 8000 0000 6080 1016 7519');
    expect(formatSaudiIban('not an iban')).toBe('not an iban');
  });
});
