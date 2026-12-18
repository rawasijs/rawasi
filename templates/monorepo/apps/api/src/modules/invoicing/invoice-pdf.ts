import {
  renderInvoiceHtml,
  renderInvoicePdf,
  type HtmlToPdf,
  type InvoiceDocument,
} from '@rawasi/invoicing';
import { allocate } from '@rawasi/shared';
import type { BuyerInput, InvoiceLine } from './invoice-math';
import type { InvoiceRow, SellerRow } from './interfaces/invoicing.repository.interface';

type InvoiceTotals = InvoiceDocument['totals'];

/** Renders the invoices' PDF (`PdfRenderer` from @rawasi/pdf), or null without Chromium. */
export const INVOICE_PDF = Symbol('INVOICE_PDF');

export const CREDIT_NOTE_TITLE = { ar: 'إشعار دائن', en: 'Credit Note' };

const address = (parts: readonly (string | null | undefined)[]) =>
  parts.filter((p): p is string => Boolean(p?.trim())).join('، ') || undefined;

/**
 * The totals as the document prints them: ZATCA's figures as issued (VAT on the standard-rated
 * lines' sum), each line's share of the VAT allocated so the lines add up to it exactly.
 */
export function printedTotals(row: InvoiceRow): InvoiceTotals {
  const lines = row.lines as unknown as InvoiceLine[];
  const taxed = lines.map((l) => (l.vatRate > 0 ? l.net : 0));
  const shares = taxed.some((n) => n > 0) ? allocate(row.vatTotal, taxed) : lines.map(() => 0);
  const byRate = new Map<number, { taxable: number; vat: number }>();
  const lineTotals = lines.map((l, i) => {
    const vat = shares[i]!;
    const bps = l.vatRate * 100;
    const rate = byRate.get(bps) ?? { taxable: 0, vat: 0 };
    byRate.set(bps, { taxable: rate.taxable + l.net, vat: rate.vat + vat });
    return { gross: l.net, discount: 0, net: l.net, vat, total: l.net + vat, taxRateBps: bps };
  });
  return {
    lines: lineTotals,
    subtotal: row.net,
    discountTotal: 0,
    vatTotal: row.vatTotal,
    total: row.grandTotal,
    vatBreakdown: [...byRate].map(([taxRateBps, v]) => ({ taxRateBps, ...v })),
  };
}

/** An issued invoice or credit note as @rawasi/invoicing prints it, with the figures it was issued with. */
export function invoiceDocumentOf(row: InvoiceRow, seller: SellerRow): InvoiceDocument {
  const buyer = row.buyer as BuyerInput;
  const lines = row.lines as unknown as InvoiceLine[];
  const notes = [
    row.corrects ? `${row.corrects.number ?? ''}: ${row.correctionReason ?? ''}` : null,
    row.notes,
  ].filter(Boolean);
  return {
    kind: row.type === 'standard' ? 'standard' : 'simplified',
    number: row.number ?? '',
    issuedAt: row.issuedAt ?? row.createdAt,
    seller: {
      name: seller.legalName,
      ...(seller.nameEn ? { nameEn: seller.nameEn } : {}),
      vatNumber: seller.vatNumber,
      crNumber: seller.crNumber,
      address: address([
        seller.buildingNumber,
        seller.street,
        seller.district,
        seller.city,
        seller.postalCode,
      ]),
    },
    ...(buyer.name || buyer.vatNumber
      ? {
          buyer: {
            name: buyer.name ?? '',
            ...(buyer.vatNumber ? { vatNumber: buyer.vatNumber } : {}),
            ...(buyer.crNumber ? { crNumber: buyer.crNumber } : {}),
            address: address([
              buyer.address?.buildingNumber,
              buyer.address?.street,
              buyer.address?.district,
              buyer.address?.city,
              buyer.address?.postalCode,
            ]),
          },
        }
      : {}),
    lines: lines.map((l) => ({
      description: l.name,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      taxRateBps: l.vatRate * 100,
    })),
    priceMode: 'exclusive',
    ...(notes.length ? { notes: notes.join('\n') } : {}),
    totals: printedTotals(row),
    qr: row.qr ?? '',
  };
}

/** The PDF of an issued document, in Arabic and English. */
export async function invoicePdf(
  row: InvoiceRow,
  seller: SellerRow,
  pdf: HtmlToPdf,
): Promise<Uint8Array> {
  return renderInvoicePdf(invoiceDocumentOf(row, seller), pdf, {
    language: 'both',
    ...(row.kind === 'credit-note' ? { title: CREDIT_NOTE_TITLE } : {}),
  });
}

/** The same document as HTML (what the PDF is made from). */
export function invoiceHtml(row: InvoiceRow, seller: SellerRow): Promise<string> {
  return renderInvoiceHtml(invoiceDocumentOf(row, seller), {
    language: 'both',
    ...(row.kind === 'credit-note' ? { title: CREDIT_NOTE_TITLE } : {}),
  });
}
