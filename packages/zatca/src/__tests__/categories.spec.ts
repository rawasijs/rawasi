import { describe, expect, it } from 'vitest';
import { ZatcaError } from '../errors';
import { invoiceHashOf } from '../stamp';
import {
  FIRST_PREVIOUS_HASH,
  ZATCA_EXEMPTION_REASONS,
  buildUbl,
  zatcaTotals,
  type ZatcaDocument,
  type ZatcaLine,
  type ZatcaParty,
} from '../ubl';
import { SELLER } from './fixtures';

const BUSINESS: ZatcaParty = {
  name: 'شركة عميل تجريبي',
  vatNumber: '399999999800003',
  address: {
    street: 'صلاح الدين',
    buildingNumber: '1111',
    additionalNumber: '2222',
    district: 'المروج',
    city: 'الرياض',
    postalCode: '12222',
    country: 'SA',
  },
};
const CITIZEN: ZatcaParty = {
  name: 'Noura Alqahtani',
  vatNumber: null,
  address: null,
  identification: { scheme: 'NAT', id: '1010101010' },
};

function document(
  n: number,
  lines: ZatcaLine[],
  options: Pick<ZatcaDocument, 'type' | 'exemptions'> &
    Partial<Pick<ZatcaDocument, 'kind' | 'buyer'>>,
): ZatcaDocument {
  const { vatTotal, grandTotal } = zatcaTotals(lines);
  const kind = options.kind ?? 'INVOICE';
  return {
    kind,
    type: options.type,
    number: `CAT-${n}`,
    uuid: `8d2a4c1e-6b3f-4e2a-9c1d-0000000000${String(n).padStart(2, '0')}`,
    counter: n,
    previousHash: FIRST_PREVIOUS_HASH,
    issueDate: '2026-12-15',
    issueTime: '23:10:00',
    currency: 'SAR',
    seller: SELLER,
    buyer: options.buyer ?? null,
    corrects: kind === 'INVOICE' ? null : { number: 'CAT-2', reason: 'Lease ended early' },
    paymentMeans: '30',
    lines,
    exemptions: options.exemptions,
    vatTotal,
    grandTotal,
  };
}

const zero = (
  name: string,
  net: number,
  vatCategory: 'Z' | 'E' | 'O',
  quantity = 1,
): ZatcaLine => ({
  name,
  quantity,
  net,
  vatRate: 0,
  vatCategory,
});

const MIXED = document(
  1,
  [
    { name: 'Consulting', quantity: 1, net: 10_000, vatRate: 15 },
    zero('Medicine', 5_000, 'Z', 2),
    zero('Bank fee', 2_500, 'E'),
    zero('Government fee', 1_000, 'O'),
  ],
  {
    type: 'SIMPLIFIED',
    exemptions: {
      Z: { code: 'VATEX-SA-35' },
      E: { code: 'VATEX-SA-29' },
      O: { code: 'VATEX-SA-OOS', reason: 'Government fees collected on behalf of the authority' },
    },
  },
);
const RENT = document(2, [zero('إيجار سكني - شهر ديسمبر', 300_000, 'E')], {
  type: 'STANDARD',
  buyer: BUSINESS,
  exemptions: { E: { code: 'VATEX-SA-30' } },
});
const RENT_CREDIT = document(3, [zero('إيجار سكني - رد جزء', 100_000, 'E')], {
  type: 'STANDARD',
  kind: 'CREDIT_NOTE',
  buyer: BUSINESS,
  exemptions: { E: { code: 'VATEX-SA-30' } },
});
const TUITION = document(4, [zero('Tuition', 250_000, 'Z')], {
  type: 'SIMPLIFIED',
  buyer: CITIZEN,
  exemptions: { Z: { code: 'VATEX-SA-EDU' } },
});

describe('documents ZATCA accepted', () => {
  /**
   * These exact documents were reported or cleared by ZATCA's developer portal on 2026-12-15, with
   * no error and no warning: any change to how they are written changes these hashes.
   */
  it.each([
    ['mixed S, Z, E and O, simplified', MIXED, 'jF9cP2ey+jcJJRrICh+a50QfoXQeEZUwCbCCgMNDWEw='],
    ['residential rent, exempt, standard', RENT, 'Or6eBS2K1O/PoP31nQV7hsBZpLlnqJRNi+sZQrK50yM='],
    ['its credit note', RENT_CREDIT, 'osBF3GvZv+l8T2+fQ//Ay7N9L4lO1oFGuKQ8vUIdhzE='],
    ['education to a citizen', TUITION, 'zqDNetMQI4JLEKw4LEHemvihevEj0wTwglSARNyvLkE='],
  ])('%s', (_name, doc, hash) => {
    expect(invoiceHashOf(buildUbl(doc))).toBe(hash);
  });
});

describe('VAT categories', () => {
  it('total VAT on the standard-rated lines only', () => {
    expect(zatcaTotals(MIXED.lines)).toEqual({ net: 18_500, vatTotal: 1_500, grandTotal: 20_000 });
    expect(zatcaTotals(RENT.lines)).toEqual({ net: 300_000, vatTotal: 0, grandTotal: 300_000 });
  });

  it('give each category its own subtotal, with ZATCA’s reason, and each line its category', () => {
    const xml = buildUbl(MIXED);
    expect(xml.match(/<cac:TaxSubtotal>/g)).toHaveLength(4);
    expect(xml).toMatch(
      /<cbc:TaxableAmount currencyID="SAR">50\.00<\/cbc:TaxableAmount>\s*<cbc:TaxAmount currencyID="SAR">0\.00<\/cbc:TaxAmount>\s*<cac:TaxCategory>\s*<cbc:ID schemeAgencyID="6" schemeID="UN\/ECE 5305">Z<\/cbc:ID>\s*<cbc:Percent>0\.00<\/cbc:Percent>\s*<cbc:TaxExemptionReasonCode>VATEX-SA-35<\/cbc:TaxExemptionReasonCode>\s*<cbc:TaxExemptionReason>Medicines and medical equipment<\/cbc:TaxExemptionReason>/,
    );
    expect(xml).toContain(
      `<cbc:TaxExemptionReason>${ZATCA_EXEMPTION_REASONS['VATEX-SA-29']!.text}</cbc:TaxExemptionReason>`,
    );
    expect(xml).toContain(
      '<cbc:TaxExemptionReason>Government fees collected on behalf of the authority</cbc:TaxExemptionReason>',
    );
    expect(xml).toMatch(
      /<cac:ClassifiedTaxCategory>\s*<cbc:ID>E<\/cbc:ID>\s*<cbc:Percent>0\.00<\/cbc:Percent>/,
    );
    expect(xml).toContain(
      '<cbc:TaxInclusiveAmount currencyID="SAR">200.00</cbc:TaxInclusiveAmount>',
    );
  });

  it('take the project’s own words for a listed code', () => {
    const xml = buildUbl({
      ...RENT,
      exemptions: { E: { code: 'VATEX-SA-30', reason: 'Residential lease' } },
    });
    expect(xml).toContain('<cbc:TaxExemptionReason>Residential lease</cbc:TaxExemptionReason>');
  });

  it('name the buyer by national ID when the reason is for a citizen', () => {
    expect(buildUbl(TUITION)).toMatch(
      /<cac:AccountingCustomerParty>\s*<cac:Party>\s*<cac:PartyIdentification>\s*<cbc:ID schemeID="NAT">1010101010<\/cbc:ID>/,
    );
  });
});

describe('what a category needs, refused before signing', () => {
  const refused = (doc: ZatcaDocument, message: string | RegExp) => {
    expect(() => buildUbl(doc)).toThrow(ZatcaError);
    expect(() => buildUbl(doc)).toThrow(message);
  };

  it('a reason for every untaxed category on the lines', () => {
    refused(
      { ...MIXED, exemptions: { Z: MIXED.exemptions!.Z!, E: MIXED.exemptions!.E! } },
      'exemptions.O',
    );
  });

  it('a code from ZATCA’s list, for its own category', () => {
    refused(
      { ...RENT, exemptions: { E: { code: 'VATEX-SA-99', reason: 'x' } } },
      'not one of ZATCA',
    );
    refused({ ...RENT, exemptions: { E: { code: 'VATEX-SA-35' } } }, 'category Z, not E');
  });

  it('a text for the free-text reason', () => {
    refused(
      document(5, [zero('Fee', 1_000, 'O')], {
        type: 'SIMPLIFIED',
        exemptions: { O: { code: 'VATEX-SA-OOS' } },
      }),
      'takes its reason as text',
    );
  });

  it('a rate of zero off the standard category, and no VAT without a standard line', () => {
    refused({ ...RENT, lines: [{ ...RENT.lines[0]!, vatRate: 15 }] }, 'carry a VAT rate of 0');
    refused({ ...RENT, vatTotal: 100 }, 'charges no VAT');
    refused(
      { ...RENT, lines: [{ ...RENT.lines[0]!, vatCategory: 'X' as 'Z' }] },
      'Unknown VAT category',
    );
  });

  it('the national ID of a citizen for education and healthcare (BR-KSA-49)', () => {
    refused({ ...TUITION, buyer: null }, /needs identification with scheme NAT/);
    refused(
      { ...TUITION, buyer: { ...CITIZEN, identification: { scheme: 'IQA', id: '2010101010' } } },
      /scheme NAT/,
    );
  });
});
