import { html, raw, type RawHtml } from '@rawasi/pdf';
import {
  formatCivilDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  type Locale,
} from '@rawasi/shared';
import QRCode from 'qrcode';
import type { InvoiceDocument, InvoiceParty } from './invoice';

export type InvoiceLanguage = Locale | 'both';

export interface RenderInvoiceOptions {
  /** `both` (default): Arabic first, English beneath each label. */
  language?: InvoiceLanguage;
  /** A `data:image/...` URL (the PDF renderer loads nothing from the network). */
  logo?: string;
  /** Extra CSS, e.g. an `@font-face` with a data-URL font that carries Arabic. */
  css?: string;
  /**
   * The document's title in place of the invoice's kind: a credit note (`إشعار دائن`, `Credit
   * Note`) printed with the same layout.
   */
  title?: { ar: string; en: string };
}

const LABELS = {
  simplified: ['فاتورة ضريبية مبسطة', 'Simplified Tax Invoice'],
  standard: ['فاتورة ضريبية', 'Tax Invoice'],
  number: ['رقم الفاتورة', 'Invoice number'],
  issuedAt: ['تاريخ الإصدار', 'Issue date'],
  supplyDate: ['تاريخ التوريد', 'Supply date'],
  dueDate: ['تاريخ الاستحقاق', 'Due date'],
  seller: ['البائع', 'Seller'],
  buyer: ['المشتري', 'Buyer'],
  vatNumber: ['الرقم الضريبي', 'VAT number'],
  crNumber: ['السجل التجاري', 'CR number'],
  description: ['الوصف', 'Description'],
  quantity: ['الكمية', 'Qty'],
  unitPrice: ['سعر الوحدة', 'Unit price'],
  discount: ['الخصم', 'Discount'],
  net: ['المبلغ الخاضع للضريبة', 'Taxable amount'],
  vatRate: ['نسبة الضريبة', 'VAT rate'],
  vat: ['ضريبة القيمة المضافة', 'VAT'],
  total: ['الإجمالي', 'Total'],
  subtotal: ['الإجمالي قبل الضريبة', 'Total excluding VAT'],
  discountTotal: ['إجمالي الخصم', 'Total discount'],
  vatTotal: ['إجمالي الضريبة', 'Total VAT'],
  grandTotal: ['الإجمالي شامل الضريبة', 'Total including VAT'],
  notes: ['ملاحظات', 'Notes'],
  currency: ['المبالغ بالريال السعودي', 'Amounts in SAR'],
} as const;

type LabelKey = keyof typeof LABELS;

function labeller(language: InvoiceLanguage) {
  /** `suffix` (a VAT rate) follows the label in each language. */
  return (key: LabelKey, suffix = ''): RawHtml => {
    const [ar, en] = LABELS[key].map((t) => (suffix ? `${t} ${suffix}` : t));
    if (language === 'ar') return raw(html`${ar}`);
    if (language === 'en') return raw(html`${en}`);
    return raw(html`${ar}<span class="en">${en}</span>`);
  };
}

/**
 * The printable invoice: seller and buyer, lines, VAT per rate, totals and the QR. Every value is
 * escaped. Amounts print with Latin digits and the dates in Asia/Riyadh, as the shared formatters
 * do everywhere.
 */
export async function renderInvoiceHtml(
  doc: InvoiceDocument,
  options: RenderInvoiceOptions = {},
): Promise<string> {
  const language = options.language ?? 'both';
  const locale: Locale = language === 'en' ? 'en' : 'ar';
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const L = labeller(language);
  const money = (h: number) => formatMoney(h, locale, { showCurrency: false });
  const percent = (bps: number) => `${formatNumber(bps / 100, locale)}%`;
  if (
    options.logo &&
    !/^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/.test(options.logo)
  )
    throw new Error('The logo must be a base64 data:image URL');

  const qrSvg = await QRCode.toString(doc.qr, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 0,
  });
  const name = (p: InvoiceParty) =>
    language === 'both' && p.nameEn
      ? raw(html`${p.name}<span class="en">${p.nameEn}</span>`)
      : raw(html`${language === 'en' ? (p.nameEn ?? p.name) : p.name}`);
  const field = (key: LabelKey, value: string) =>
    raw(html`<div class="field"><span>${L(key)}</span><bdi>${value}</bdi></div>`);
  const party = (title: LabelKey, p: InvoiceParty) =>
    raw(
      html` <section class="party">
        <h2>${L(title)}</h2>
        <p class="name">${name(p)}</p>
        ${p.vatNumber ? field('vatNumber', p.vatNumber) : ''}
        ${p.crNumber ? field('crNumber', p.crNumber) : ''}
        ${p.address ? raw(html`<p>${p.address}</p>`) : ''}
        ${p.phone ? raw(html`<p><bdi>${p.phone}</bdi></p>`) : ''}
      </section>`,
    );
  const meta = (key: LabelKey, value: string) =>
    raw(
      html`<tr>
        <th>${L(key)}</th>
        <td><bdi>${value}</bdi></td>
      </tr>`,
    );

  const lines = doc.lines.map((l, i) => {
    const t = doc.totals.lines[i]!;
    const description =
      language === 'en'
        ? (l.descriptionEn ?? l.description)
        : language === 'both' && l.descriptionEn
          ? raw(html`${l.description}<span class="en">${l.descriptionEn}</span>`)
          : l.description;
    return raw(
      html`<tr>
        <td>${i + 1}</td>
        <td class="desc">${description}</td>
        <td>${formatNumber(l.quantity, locale)}</td>
        <td>${money(l.unitPrice)}</td>
        <td>${t.discount ? money(t.discount) : ''}</td>
        <td>${money(t.net)}</td>
        <td>${percent(t.taxRateBps)}</td>
        <td>${money(t.vat)}</td>
        <td>${money(t.total)}</td>
      </tr>`,
    );
  });
  const total = (key: LabelKey, amount: number, cls = '') =>
    raw(
      html`<tr class="${cls}">
        <th>${L(key)}</th>
        <td>${money(amount)}</td>
      </tr>`,
    );
  const breakdown =
    doc.totals.vatBreakdown.length > 1
      ? doc.totals.vatBreakdown.map((b) =>
          raw(
            html`<tr>
              <th>${L('vat', percent(b.taxRateBps))}</th>
              <td>${money(b.vat)}</td>
            </tr>`,
          ),
        )
      : [];

  return html`<!doctype html>
    <html lang="${locale}" dir="${dir}">
      <head>
        <meta charset="utf-8" />
        <title>${doc.number}</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: 'Tajawal', 'Noto Sans Arabic', 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #111; margin: 0; }
          h1 { font-size: 18px; margin: 0; }
          h2 { font-size: 12px; margin: 0 0 4px; color: #444; }
          .en { display: block; font-size: 0.8em; color: #666; direction: ltr; text-align: ${dir === 'rtl' ? 'right' : 'left'}; }
          .lines th .en { text-align: center; }
          header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 12px; }
          header img { max-height: 56px; max-width: 160px; }
          .qr svg { width: 96px; height: 96px; }
          .parties { display: flex; gap: 16px; margin-bottom: 12px; }
          .party { flex: 1; border: 1px solid #ddd; padding: 8px; }
          .party p { margin: 2px 0; }
          .party .name { font-weight: 600; }
          .field { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; margin: 4px 0; }
          table { border-collapse: collapse; width: 100%; }
          .meta th, .totals th { text-align: start; font-weight: 500; padding: 2px 8px 2px 0; }
          .meta td, .totals td { text-align: end; padding: 2px 0; }
          .lines { margin-bottom: 12px; font-variant-numeric: tabular-nums; }
          .lines th { background: #f3f3f3; font-weight: 600; }
          .lines th, .lines td { border: 1px solid #ddd; padding: 4px; text-align: center; }
          .lines td.desc { text-align: start; }
          .totals { width: 50%; margin-inline-start: auto; font-variant-numeric: tabular-nums; }
          .totals .grand th, .totals .grand td { font-weight: 700; border-top: 2px solid #111; padding-top: 4px; }
          .notes { margin: 0; white-space: pre-wrap; }
          section { margin-top: 12px; }
          .party { margin-top: 0; }
          .currency { color: #666; margin-top: 4px; }
          ${raw(options.css ?? '')}
        </style>
      </head>
      <body>
        <header>
          <div>
            ${options.logo ? raw(html`<img src="${options.logo}" alt="" />`) : ''}
            <h1>
              ${
                options.title
                  ? raw(
                      language === 'both'
                        ? html`${options.title.ar}<span class="en">${options.title.en}</span>`
                        : html`${language === 'en' ? options.title.en : options.title.ar}`,
                    )
                  : L(doc.kind)
              }
            </h1>
            <table class="meta">
              ${meta('number', doc.number)}
              ${meta('issuedAt', formatDateTime(doc.issuedAt, locale))}
              ${doc.supplyDate ? meta('supplyDate', formatCivilDate(doc.supplyDate, locale)) : ''}
              ${doc.dueDate ? meta('dueDate', formatCivilDate(doc.dueDate, locale)) : ''}
            </table>
          </div>
          <div class="qr">${raw(qrSvg)}</div>
        </header>
        <div class="parties">
          ${party('seller', doc.seller)} ${doc.buyer ? party('buyer', doc.buyer) : ''}
        </div>
        <table class="lines">
          <thead>
            <tr>
              <th>#</th>
              <th>${L('description')}</th>
              <th>${L('quantity')}</th>
              <th>${L('unitPrice')}</th>
              <th>${L('discount')}</th>
              <th>${L('net')}</th>
              <th>${L('vatRate')}</th>
              <th>${L('vat')}</th>
              <th>${L('total')}</th>
            </tr>
          </thead>
          <tbody>
            ${lines}
          </tbody>
        </table>
        <table class="totals">
          ${total('subtotal', doc.totals.subtotal)}
          ${doc.totals.discountTotal ? total('discountTotal', doc.totals.discountTotal) : ''}
          ${breakdown} ${total('vatTotal', doc.totals.vatTotal)}
          ${total('grandTotal', doc.totals.total, 'grand')}
        </table>
        <p class="currency">${L('currency')}</p>
        ${
          doc.notes
            ? raw(
                html`<section>
                  <h2>${L('notes')}</h2>
                  <p class="notes">${doc.notes}</p>
                </section>`,
              )
            : ''
        }
      </body>
    </html>`;
}

/** Anything that renders HTML to PDF; `PdfRenderer` from `@rawasi/pdf` is one. */
export interface HtmlToPdf {
  render(html: string, options?: { format?: 'A4' }): Promise<Uint8Array>;
}

/** The invoice as a PDF (A4). */
export async function renderInvoicePdf(
  doc: InvoiceDocument,
  renderer: HtmlToPdf,
  options: RenderInvoiceOptions = {},
): Promise<Uint8Array> {
  return renderer.render(await renderInvoiceHtml(doc, options), { format: 'A4' });
}
