import type { ZatcaDocument, ZatcaParty } from './ubl';

/**
 * The six documents a unit is checked with. A unit declared for standard and simplified documents
 * (`1100`) must pass ZATCA's compliance step with an invoice, a credit note and a debit note of
 * each: simulation and production refuse the production CSID until all six are in, and "test the
 * connection" sends them again. Their seller is the project's; their buyer is a fixed sample
 * business, so the standard ones can be cleared.
 */

export const SAMPLE_KINDS = [
  'STANDARD_INVOICE',
  'SIMPLIFIED_INVOICE',
  'STANDARD_CREDIT_NOTE',
  'SIMPLIFIED_CREDIT_NOTE',
  'STANDARD_DEBIT_NOTE',
  'SIMPLIFIED_DEBIT_NOTE',
] as const;

export type SampleKind = (typeof SAMPLE_KINDS)[number];

const SAMPLE_BUYER: ZatcaParty = {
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

export function sampleDocument(
  kind: SampleKind,
  base: Pick<
    ZatcaDocument,
    'seller' | 'uuid' | 'counter' | 'previousHash' | 'issueDate' | 'issueTime'
  > & { number: string },
): ZatcaDocument {
  const standard = kind.startsWith('STANDARD');
  const credit = kind.endsWith('CREDIT_NOTE');
  const debit = kind.endsWith('DEBIT_NOTE');
  return {
    ...base,
    kind: credit ? 'CREDIT_NOTE' : debit ? 'DEBIT_NOTE' : 'INVOICE',
    type: standard ? 'STANDARD' : 'SIMPLIFIED',
    currency: 'SAR',
    buyer: standard ? SAMPLE_BUYER : null,
    corrects: credit
      ? { number: 'SAMPLE-INV-1', reason: 'Returned item' }
      : debit
        ? { number: 'SAMPLE-INV-1', reason: 'Price adjustment' }
        : null,
    paymentMeans: '10',
    // 2 × 50.00 + 1 × 12.34, VAT 15%.
    lines: [
      { name: 'منتج تجريبي', quantity: 2, net: 10_000, vatRate: 15 },
      { name: 'Shipping', quantity: 1, net: 1_234, vatRate: 15 },
    ],
    vatTotal: 1_685,
    grandTotal: 12_919,
  };
}
