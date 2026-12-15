import { allocate, VAT_RATE_BPS, type Halalas } from '@rawasi/shared';

export type Discount = { type: 'percent'; bps: number } | { type: 'amount'; amount: Halalas };

export interface LineInput {
  /** Up to 3 decimals (1.5 hours, 0.25 kg). */
  quantity: number;
  /** Price of one unit, in halalas, VAT-inclusive or not as `priceMode` says. */
  unitPrice: Halalas;
  discount?: Discount;
  /** VAT rate in basis points; 0 for zero-rated or exempt lines. Default 15%. */
  taxRateBps?: number;
}

export interface LineTotals {
  /** quantity × unit price, before discount. */
  gross: Halalas;
  discount: Halalas;
  /** Taxable amount, VAT excluded. */
  net: Halalas;
  vat: Halalas;
  /** What the customer pays for the line. */
  total: Halalas;
  taxRateBps: number;
}

export interface InvoiceTotals {
  lines: LineTotals[];
  /** Sum of net amounts (VAT excluded), after all discounts. */
  subtotal: Halalas;
  discountTotal: Halalas;
  vatTotal: Halalas;
  total: Halalas;
  /** One row per VAT rate, as tax invoices show it. */
  vatBreakdown: { taxRateBps: number; taxable: Halalas; vat: Halalas }[];
}

export interface InvoiceOptions {
  /** `inclusive`: unit prices include VAT (what Saudi shops quote). `exclusive`: VAT is added. */
  priceMode: 'inclusive' | 'exclusive';
  /** A discount on the whole invoice, spread over the lines in proportion to their amounts. */
  invoiceDiscount?: Discount;
}

const roundHalf = (x: number) => Math.sign(x) * Math.round(Math.abs(x));

function lineGross(l: LineInput): Halalas {
  if (!Number.isInteger(l.unitPrice) || l.unitPrice < 0)
    throw new RangeError('unitPrice must be non-negative halalas');
  if (!(l.quantity > 0) || Math.round(l.quantity * 1000) !== l.quantity * 1000)
    throw new RangeError('quantity must be positive with at most 3 decimals');
  return roundHalf((l.unitPrice * Math.round(l.quantity * 1000)) / 1000);
}

function discountOf(amount: Halalas, d: Discount | undefined): Halalas {
  if (!d) return 0;
  const raw = d.type === 'percent' ? roundHalf((amount * d.bps) / 10_000) : d.amount;
  if (raw < 0) throw new RangeError('discount cannot be negative');
  return Math.min(raw, amount);
}

/**
 * Invoice totals the way a tax invoice states them: each line rounded to the halala, VAT per
 * line, totals as sums of lines (so the printed lines always add up). Line discounts first,
 * then the invoice discount spread over lines.
 */
export function computeInvoice(
  lines: readonly LineInput[],
  options: InvoiceOptions,
): InvoiceTotals {
  const gross = lines.map(lineGross);
  const lineDiscounts = lines.map((l, i) => discountOf(gross[i]!, l.discount));
  const afterLine = gross.map((g, i) => g - lineDiscounts[i]!);
  const sumAfter = afterLine.reduce((s, x) => s + x, 0);
  const invDiscount = discountOf(sumAfter, options.invoiceDiscount);
  const spread =
    invDiscount > 0 && sumAfter > 0 ? allocate(invDiscount, afterLine) : afterLine.map(() => 0);

  const out: LineTotals[] = lines.map((l, i) => {
    const rate = l.taxRateBps ?? VAT_RATE_BPS;
    const amount = afterLine[i]! - spread[i]!;
    let net: Halalas;
    let vat: Halalas;
    if (options.priceMode === 'inclusive') {
      net = roundHalf((amount * 10_000) / (10_000 + rate));
      vat = amount - net;
    } else {
      net = amount;
      vat = roundHalf((amount * rate) / 10_000);
    }
    return {
      gross: gross[i]!,
      discount: lineDiscounts[i]! + spread[i]!,
      net,
      vat,
      total: net + vat,
      taxRateBps: rate,
    };
  });

  const byRate = new Map<number, { taxable: number; vat: number }>();
  for (const l of out) {
    const r = byRate.get(l.taxRateBps) ?? { taxable: 0, vat: 0 };
    r.taxable += l.net;
    r.vat += l.vat;
    byRate.set(l.taxRateBps, r);
  }
  const sum = (k: keyof LineTotals) => out.reduce((s, l) => s + l[k], 0);
  return {
    lines: out,
    subtotal: sum('net'),
    discountTotal: sum('discount'),
    vatTotal: sum('vat'),
    total: sum('total'),
    vatBreakdown: [...byRate.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([taxRateBps, v]) => ({ taxRateBps, ...v })),
  };
}
