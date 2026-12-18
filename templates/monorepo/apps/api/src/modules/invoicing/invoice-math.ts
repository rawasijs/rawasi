import {
  documentTypeFor,
  nationalAddress,
  ZATCA_EXEMPTION_REASONS,
  zatcaTotals,
  type NationalAddress,
  type ZatcaExemption,
  type ZatcaUntaxedCategory,
  type ZatcaVatCategory,
} from '@rawasi/zatca';

/** The VAT rate on a standard-rated line, in per cent. */
export const STANDARD_VAT_RATE = 15;

/** A line as it is written: what was sold, how many, at what price before VAT (halalas). */
export interface LineInput {
  name: string;
  quantity: number;
  unitPrice: number;
  vatCategory?: ZatcaVatCategory;
}

/** A line as it is kept: its net (quantity × price, half up) and its rate. */
export interface InvoiceLine {
  name: string;
  quantity: number;
  unitPrice: number;
  vatCategory: ZatcaVatCategory;
  vatRate: number;
  net: number;
}

/** The buyer's national address, as it is typed: every part optional. */
export type AddressInput = Partial<Record<keyof NationalAddress, string | null>>;

export interface BuyerInput {
  name?: string | null;
  /** Where the invoice is emailed when it is issued. */
  email?: string | null;
  vatNumber?: string | null;
  crNumber?: string | null;
  address?: AddressInput | null;
  /** `NAT` (a citizen's national ID), `IQA`, `TIN`, `CRN`, `PAS`. */
  identification?: { scheme: string; id: string } | null;
}

export type Exemptions = Partial<Record<ZatcaUntaxedCategory, ZatcaExemption>>;

/** `net = quantity × unitPrice`, half up, in integers (quantities carry up to three decimals). */
export function lineNet(quantity: number, unitPrice: number): number {
  const thousandths = BigInt(Math.round(quantity * 1000));
  return Number((thousandths * BigInt(unitPrice) * 2n + 1000n) / 2000n);
}

export function linesOf(input: readonly LineInput[]): InvoiceLine[] {
  return input.map((line) => {
    const vatCategory = line.vatCategory ?? 'S';
    return {
      name: line.name.trim(),
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      vatCategory,
      vatRate: vatCategory === 'S' ? STANDARD_VAT_RATE : 0,
      net: lineNet(line.quantity, line.unitPrice),
    };
  });
}

/** The totals ZATCA checks, in halalas: the same figures are printed. */
export function totalsOf(lines: readonly InvoiceLine[]) {
  return zatcaTotals(lines.map(({ net, vatRate, vatCategory }) => ({ net, vatRate, vatCategory })));
}

/**
 * What is wrong with the reasons given for the untaxed lines: one per category on the lines, a
 * code of that category from ZATCA's list, a text for `VATEX-SA-OOS`, the buyer's national ID for
 * education and healthcare. Empty when nothing is.
 */
export function exemptionProblems(
  lines: readonly InvoiceLine[],
  exemptions: Exemptions | null | undefined,
  buyer: BuyerInput,
): { field: string; reason: string }[] {
  const problems: { field: string; reason: string }[] = [];
  const used = new Set(lines.map((l) => l.vatCategory).filter((c) => c !== 'S'));
  for (const category of used as Set<ZatcaUntaxedCategory>) {
    const field = `exemptions.${category}`;
    const given = exemptions?.[category];
    const known = given ? ZATCA_EXEMPTION_REASONS[given.code] : undefined;
    if (!given) problems.push({ field, reason: 'missing' });
    else if (known?.category !== category) problems.push({ field, reason: 'code' });
    else if (known.text === null && !given.reason?.trim())
      problems.push({ field, reason: 'reason' });
    else if (
      (given.code === 'VATEX-SA-EDU' || given.code === 'VATEX-SA-HEA') &&
      (buyer.identification?.scheme !== 'NAT' || !buyer.identification.id.trim())
    )
      problems.push({ field: 'buyer.identification', reason: 'national-id' });
  }
  for (const category of Object.keys(exemptions ?? {}))
    if (!used.has(category as ZatcaUntaxedCategory))
      problems.push({ field: `exemptions.${category}`, reason: 'unused' });
  return problems;
}

/** The buyer's address when every part is there and well formed, else null. */
export const buyerAddress = (buyer: BuyerInput): NationalAddress | null =>
  buyer.address ? nationalAddress(buyer.address) : null;

/**
 * `standard` for a business with a VAT number and a full national address (cleared by ZATCA
 * before it is handed over), `simplified` for anyone else (reported).
 */
export function invoiceTypeOf(buyer: BuyerInput): 'standard' | 'simplified' {
  const vatNumber = buyer.vatNumber?.trim() || null;
  return documentTypeFor({ name: buyer.name ?? '', vatNumber, address: buyerAddress(buyer) }) ===
    'STANDARD'
    ? 'standard'
    : 'simplified';
}
