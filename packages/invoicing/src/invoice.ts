import {
  computeInvoice,
  type Discount,
  type InvoiceTotals,
  type LineInput,
} from '@rawasi/accounting';
import { businessToday, formatSequence, zatcaQr } from '@rawasi/shared';

/** A party on the invoice. Names are as they should print; `nameEn` adds an English line. */
export interface InvoiceParty {
  name: string;
  nameEn?: string;
  /** 15 digits, starting and ending with 3. Required for the seller. */
  vatNumber?: string;
  /** Commercial registration number. */
  crNumber?: string;
  address?: string;
  phone?: string;
}

export interface InvoiceLineInput extends LineInput {
  description: string;
  descriptionEn?: string;
}

/**
 * `simplified`: to a consumer (B2C), QR required. `standard`: to a business (B2B), the buyer's
 * name required.
 */
export type InvoiceKind = 'simplified' | 'standard';

export interface InvoiceInput {
  kind: InvoiceKind;
  /** From `nextInvoiceNumber`, taken in the transaction that saves the invoice. */
  number: string;
  issuedAt: Date;
  /** Civil date of supply when it differs from the issue date (`YYYY-MM-DD`). */
  supplyDate?: string;
  dueDate?: string;
  seller: InvoiceParty & { vatNumber: string };
  buyer?: InvoiceParty;
  lines: InvoiceLineInput[];
  /** `inclusive` (what Saudi shops quote) or `exclusive`. */
  priceMode: 'inclusive' | 'exclusive';
  invoiceDiscount?: Discount;
  notes?: string;
}

export interface InvoiceDocument extends InvoiceInput {
  totals: InvoiceTotals;
  /** The ZATCA phase-1 QR payload (base64 TLV); render it with `renderInvoiceHtml`. */
  qr: string;
}

export class InvoiceError extends Error {}

/**
 * Validates an invoice and computes what it prints: totals per line and per VAT rate (from
 * `@rawasi/accounting`, so the lines always add up) and the QR payload. Pure: store the result
 * as the invoice, then render it as often as needed.
 */
export function buildInvoice(input: InvoiceInput): InvoiceDocument {
  if (input.lines.length === 0) throw new InvoiceError('An invoice needs at least one line');
  if (!input.number.trim()) throw new InvoiceError('An invoice needs a number');
  if (input.lines.some((l) => !l.description.trim()))
    throw new InvoiceError('Every line needs a description');
  if (input.kind === 'standard' && !input.buyer?.name.trim())
    throw new InvoiceError("A standard tax invoice needs the buyer's name");
  if (Number.isNaN(input.issuedAt.getTime())) throw new InvoiceError('Invalid issue time');
  const totals = computeInvoice(input.lines, {
    priceMode: input.priceMode,
    ...(input.invoiceDiscount ? { invoiceDiscount: input.invoiceDiscount } : {}),
  });
  const qr = zatcaQr({
    sellerName: input.seller.name,
    vatNumber: input.seller.vatNumber,
    timestamp: input.issuedAt,
    totalWithVat: totals.total,
    vatTotal: totals.vatTotal,
  });
  return { ...input, totals, qr };
}

/** The counter the project's database keeps (the templates' `PrismaSequences` / `TypeOrmSequences`). */
export interface SequenceCounter {
  next(name: string, period: string): Promise<number>;
}

/**
 * The next invoice number, `INV-2026-000123`: one counter per prefix and business year
 * (Asia/Riyadh). Call it inside the transaction that saves the invoice, so a rollback returns
 * the number and the series has no gaps.
 */
export async function nextInvoiceNumber(
  sequences: SequenceCounter,
  now: Date,
  prefix = 'INV',
): Promise<string> {
  const year = Number(businessToday(now).slice(0, 4));
  return formatSequence(prefix, await sequences.next(prefix, String(year)), { year });
}
