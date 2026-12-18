import { describe, expect, it } from 'vitest';
import { exemptionProblems, invoiceTypeOf, lineNet, linesOf, totalsOf } from '../invoice-math';

describe('invoice math', () => {
  it('works out a line’s net in integers, half up', () => {
    expect(lineNet(2, 10_000)).toBe(20_000);
    expect(lineNet(1.5, 333)).toBe(500); // 499.5
    expect(lineNet(0.001, 1)).toBe(0);
    expect(lineNet(3.333, 300)).toBe(1000); // 999.9
  });

  it('takes 15% on standard-rated lines only, on their sum', () => {
    const lines = linesOf([
      { name: 'a', quantity: 1, unitPrice: 333 },
      { name: 'b', quantity: 1, unitPrice: 333 },
      { name: 'rent', quantity: 1, unitPrice: 1_000, vatCategory: 'E' },
    ]);
    expect(lines.map((l) => l.vatRate)).toEqual([15, 15, 0]);
    expect(totalsOf(lines)).toEqual({ net: 1_666, vatTotal: 100, grandTotal: 1_766 });
  });

  it('asks one reason of ZATCA’s list for each untaxed category on the lines', () => {
    const lines = linesOf([
      { name: 'rent', quantity: 1, unitPrice: 1, vatCategory: 'E' },
      { name: 'export', quantity: 1, unitPrice: 1, vatCategory: 'Z' },
    ]);
    expect(exemptionProblems(lines, {}, {})).toEqual([
      { field: 'exemptions.E', reason: 'missing' },
      { field: 'exemptions.Z', reason: 'missing' },
    ]);
    expect(
      exemptionProblems(
        lines,
        { E: { code: 'VATEX-SA-30' }, Z: { code: 'VATEX-SA-30' }, O: { code: 'VATEX-SA-OOS' } },
        {},
      ),
    ).toEqual([
      { field: 'exemptions.Z', reason: 'code' },
      { field: 'exemptions.O', reason: 'unused' },
    ]);
    const oos = linesOf([{ name: 'x', quantity: 1, unitPrice: 1, vatCategory: 'O' }]);
    expect(exemptionProblems(oos, { O: { code: 'VATEX-SA-OOS' } }, {})).toEqual([
      { field: 'exemptions.O', reason: 'reason' },
    ]);
    expect(exemptionProblems(oos, { O: { code: 'VATEX-SA-OOS', reason: 'Gift' } }, {})).toEqual([]);
    const school = linesOf([{ name: 'fees', quantity: 1, unitPrice: 1, vatCategory: 'Z' }]);
    expect(exemptionProblems(school, { Z: { code: 'VATEX-SA-EDU' } }, {})).toEqual([
      { field: 'buyer.identification', reason: 'national-id' },
    ]);
    expect(
      exemptionProblems(
        school,
        { Z: { code: 'VATEX-SA-EDU' } },
        { identification: { scheme: 'NAT', id: '1000000008' } },
      ),
    ).toEqual([]);
  });

  it('makes a business with a VAT number and a full address standard, anyone else simplified', () => {
    const address = {
      street: 'S',
      buildingNumber: '1111',
      additionalNumber: '2222',
      district: 'D',
      city: 'C',
      postalCode: '12345',
    };
    expect(invoiceTypeOf({ name: 'Co', vatNumber: '311111111111113', address })).toBe('standard');
    expect(invoiceTypeOf({ name: 'Co', vatNumber: '311111111111113' })).toBe('simplified');
    expect(
      invoiceTypeOf({
        name: 'Co',
        vatNumber: '311111111111113',
        address: { ...address, postalCode: '1' },
      }),
    ).toBe('simplified');
    expect(invoiceTypeOf({})).toBe('simplified');
  });
});
