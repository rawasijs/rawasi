import { toDecimalString } from '@rawasi/shared';
import { ZatcaError } from './errors';

/**
 * A document as ZATCA's UBL 2.1 XML.
 *
 * Written by hand, in one fixed layout, because the invoice hash is taken of the XML's canonical
 * form: a layout we control is a canonical form we know. Every element sits on its own line,
 * indented four spaces a level, with no self-closing tags and no attributes out of order, so
 * canonicalising it is removing three blocks and the declaration (`stamp.ts`).
 *
 * Money arrives as integer halalas and leaves as two-place decimals here and nowhere else.
 */

export interface NationalAddress {
  street: string;
  /** Four digits. */
  buildingNumber: string;
  /** Four digits: required on a Saudi address (BR-KSA-09, BR-KSA-63). */
  additionalNumber: string;
  district: string;
  city: string;
  /** Five digits. */
  postalCode: string;
  /** ISO 3166-1 alpha-2. */
  country: string;
}

export interface ZatcaParty {
  name: string;
  vatNumber: string | null;
  /** Commercial registration: the seller's other identifier (BR-KSA-08). */
  crNumber?: string | null;
  address: NationalAddress | null;
}

export interface ZatcaSeller extends ZatcaParty {
  vatNumber: string;
  crNumber: string;
  address: NationalAddress;
}

export interface ZatcaLine {
  name: string;
  quantity: number;
  /** Halalas, VAT excluded. */
  net: number;
  /** Per cent: the standard rate, 15. */
  vatRate: number;
}

export type ZatcaDocumentKind = 'INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE';
/** `STANDARD`: to a business with a VAT number, cleared. `SIMPLIFIED`: to anyone else, reported. */
export type ZatcaDocumentType = 'STANDARD' | 'SIMPLIFIED';

export interface ZatcaDocument {
  kind: ZatcaDocumentKind;
  type: ZatcaDocumentType;
  number: string;
  uuid: string;
  /** The invoice counter value (ICV). */
  counter: number;
  /** The previous document's invoice hash (PIH). */
  previousHash: string;
  /** `YYYY-MM-DD` and `HH:mm:ss`, on the seller's clock. */
  issueDate: string;
  issueTime: string;
  currency: string;
  seller: ZatcaSeller;
  /** Null on a simplified document. */
  buyer: ZatcaParty | null;
  /** A credit or debit note's: the invoice it corrects, and why. */
  corrects: { number: string; reason: string } | null;
  /** UNTDID 4461: `ZATCA_PAYMENT_MEANS`. */
  paymentMeans: string;
  lines: ZatcaLine[];
  /** Halalas: the VAT the document charges, and what it comes to with it. */
  vatTotal: number;
  grandTotal: number;
}

/** The previous-invoice hash a unit's first document carries. */
export const FIRST_PREVIOUS_HASH =
  'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==';

export const SIGNATURE_PLACEHOLDER = '<!--signature-->';
export const QR_PLACEHOLDER = '<!--qr-->';

function text(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r/g, '&#xD;');
}

function attribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

const amount = toDecimalString;

/** Half up, in integers: `net × rate / 100`. */
function vatOf(net: number, rate: number): number {
  const scaled = BigInt(net) * BigInt(Math.round(rate * 100));
  return Number((scaled * 2n + 10_000n) / 20_000n);
}

/**
 * The totals ZATCA checks a document against, in halalas: the lines' sum, the VAT on it at the
 * rate (half up), and the two together. Use them for `vatTotal` and `grandTotal`, and print the
 * same figures on the invoice.
 */
export function zatcaTotals(lines: Pick<ZatcaLine, 'net' | 'vatRate'>[]): {
  net: number;
  vatTotal: number;
  grandTotal: number;
} {
  const net = lines.reduce((sum, line) => sum + line.net, 0);
  const vatTotal = vatOf(net, lines[0]?.vatRate ?? 0);
  return { net, vatTotal, grandTotal: net + vatTotal };
}

type Child = string | El | null | false | undefined;
interface El {
  name: string;
  attributes?: Record<string, string>;
  children: Child[];
}

function el(name: string, attributes: Record<string, string> | null, ...children: Child[]): El {
  return { name, attributes: attributes ?? undefined, children };
}

function render(node: El, depth: number): string {
  const pad = '    '.repeat(depth);
  // Canonical order: namespace declarations first, then attributes by name (C14N).
  const attrs = Object.entries(node.attributes ?? {})
    .sort(([a], [b]) =>
      a.startsWith('xmlns') === b.startsWith('xmlns')
        ? a < b
          ? -1
          : a > b
            ? 1
            : 0
        : a.startsWith('xmlns')
          ? -1
          : 1,
    )
    .map(([key, value]) => ` ${key}="${attribute(value)}"`)
    .join('');
  const children = node.children.filter(
    (child): child is string | El => child !== null && child !== false && child !== undefined,
  );
  if (children.length === 1 && typeof children[0] === 'string') {
    const only = children[0];
    return `${pad}<${node.name}${attrs}>${only.startsWith('<!--') ? only : text(only)}</${node.name}>`;
  }
  const inner = children
    .map((child) => (typeof child === 'string' ? `${pad}    ${child}` : render(child, depth + 1)))
    .join('\n');
  return `${pad}<${node.name}${attrs}>\n${inner}\n${pad}</${node.name}>`;
}

const money = (currency: string) => ({ currencyID: currency });

function address(value: NationalAddress): El {
  return el(
    'cac:PostalAddress',
    null,
    el('cbc:StreetName', null, value.street),
    el('cbc:BuildingNumber', null, value.buildingNumber),
    el('cbc:PlotIdentification', null, value.additionalNumber),
    el('cbc:CitySubdivisionName', null, value.district),
    el('cbc:CityName', null, value.city),
    el('cbc:PostalZone', null, value.postalCode),
    el('cac:Country', null, el('cbc:IdentificationCode', null, value.country)),
  );
}

function party(value: ZatcaParty, seller: boolean): El {
  return el(
    'cac:Party',
    null,
    seller && value.crNumber
      ? el('cac:PartyIdentification', null, el('cbc:ID', { schemeID: 'CRN' }, value.crNumber))
      : null,
    value.address ? address(value.address) : null,
    value.vatNumber
      ? el(
          'cac:PartyTaxScheme',
          null,
          el('cbc:CompanyID', null, value.vatNumber),
          el('cac:TaxScheme', null, el('cbc:ID', null, 'VAT')),
        )
      : null,
    el('cac:PartyLegalEntity', null, el('cbc:RegistrationName', null, value.name)),
  );
}

function taxCategory(tag: string, rate: number, scheme: boolean): El {
  return el(
    tag,
    null,
    el('cbc:ID', scheme ? { schemeID: 'UN/ECE 5305', schemeAgencyID: '6' } : null, 'S'),
    el('cbc:Percent', null, rate.toFixed(2)),
    el(
      'cac:TaxScheme',
      null,
      el('cbc:ID', scheme ? { schemeID: 'UN/ECE 5153', schemeAgencyID: '6' } : null, 'VAT'),
    ),
  );
}

/** The quantity's unit price, VAT excluded: enough places that price × quantity is the line. */
function unitPrice(net: number, quantity: number): string {
  const value = net / 100 / quantity;
  return Number.isInteger(net / quantity) ? amount(net / quantity) : value.toFixed(6);
}

/**
 * Lines at the standard rate only, all at one rate: zero-rated, exempt and out-of-scope lines need
 * their own tax categories and exemption reasons, which this builder does not write yet. Refused
 * here rather than signed wrong.
 */
function assertSupported(doc: ZatcaDocument): void {
  if (doc.lines.length === 0) {
    throw new ZatcaError('ZATCA_DOCUMENT_INVALID', 'A document needs at least one line.');
  }
  const rates = new Set(doc.lines.map((line) => line.vatRate));
  const [rate] = rates;
  if (rates.size !== 1 || !(rate! > 0)) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      'Every line must carry the same standard VAT rate: zero-rated, exempt and out-of-scope lines are not supported yet.',
    );
  }
}

/**
 * The unsigned XML. The signature and the QR are placeholders that `stamp` fills, since both are
 * made from the hash of everything else.
 */
export function buildUbl(doc: ZatcaDocument): string {
  assertSupported(doc);
  const currency = money(doc.currency);
  const net = doc.lines.reduce((sum, line) => sum + line.net, 0);
  const rate = doc.lines[0]!.vatRate;
  const note = doc.kind !== 'INVOICE';
  const typeCode = doc.kind === 'CREDIT_NOTE' ? '381' : doc.kind === 'DEBIT_NOTE' ? '383' : '388';

  const root = el(
    'Invoice',
    {
      xmlns: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
      'xmlns:cac': 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
      'xmlns:cbc': 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
      'xmlns:ext': 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
    },
    SIGNATURE_PLACEHOLDER,
    el('cbc:ProfileID', null, 'reporting:1.0'),
    el('cbc:ID', null, doc.number),
    el('cbc:UUID', null, doc.uuid),
    el('cbc:IssueDate', null, doc.issueDate),
    el('cbc:IssueTime', null, doc.issueTime),
    el('cbc:InvoiceTypeCode', { name: doc.type === 'STANDARD' ? '0100000' : '0200000' }, typeCode),
    el('cbc:DocumentCurrencyCode', null, doc.currency),
    el('cbc:TaxCurrencyCode', null, doc.currency),
    note && doc.corrects
      ? el(
          'cac:BillingReference',
          null,
          el('cac:InvoiceDocumentReference', null, el('cbc:ID', null, doc.corrects.number)),
        )
      : null,
    el(
      'cac:AdditionalDocumentReference',
      null,
      el('cbc:ID', null, 'ICV'),
      el('cbc:UUID', null, String(doc.counter)),
    ),
    el(
      'cac:AdditionalDocumentReference',
      null,
      el('cbc:ID', null, 'PIH'),
      el(
        'cac:Attachment',
        null,
        el('cbc:EmbeddedDocumentBinaryObject', { mimeCode: 'text/plain' }, doc.previousHash),
      ),
    ),
    QR_PLACEHOLDER,
    el(
      'cac:Signature',
      null,
      el('cbc:ID', null, 'urn:oasis:names:specification:ubl:signature:Invoice'),
      el('cbc:SignatureMethod', null, 'urn:oasis:names:specification:ubl:dsig:enveloped:xades'),
    ),
    el('cac:AccountingSupplierParty', null, party(doc.seller, true)),
    el(
      'cac:AccountingCustomerParty',
      null,
      doc.buyer
        ? party(doc.buyer, false)
        : el(
            'cac:Party',
            null,
            el('cac:PartyLegalEntity', null, el('cbc:RegistrationName', null, '-')),
          ),
    ),
    el('cac:Delivery', null, el('cbc:ActualDeliveryDate', null, doc.issueDate)),
    el(
      'cac:PaymentMeans',
      null,
      el('cbc:PaymentMeansCode', null, doc.paymentMeans),
      note && doc.corrects ? el('cbc:InstructionNote', null, doc.corrects.reason) : null,
    ),
    el('cac:TaxTotal', null, el('cbc:TaxAmount', currency, amount(doc.vatTotal))),
    el(
      'cac:TaxTotal',
      null,
      el('cbc:TaxAmount', currency, amount(doc.vatTotal)),
      el(
        'cac:TaxSubtotal',
        null,
        el('cbc:TaxableAmount', currency, amount(net)),
        el('cbc:TaxAmount', currency, amount(doc.vatTotal)),
        taxCategory('cac:TaxCategory', rate, true),
      ),
    ),
    el(
      'cac:LegalMonetaryTotal',
      null,
      el('cbc:LineExtensionAmount', currency, amount(net)),
      el('cbc:TaxExclusiveAmount', currency, amount(net)),
      el('cbc:TaxInclusiveAmount', currency, amount(net + doc.vatTotal)),
      el('cbc:AllowanceTotalAmount', currency, amount(0)),
      el('cbc:PrepaidAmount', currency, amount(0)),
      net + doc.vatTotal !== doc.grandTotal
        ? el('cbc:PayableRoundingAmount', currency, amount(doc.grandTotal - net - doc.vatTotal))
        : null,
      el('cbc:PayableAmount', currency, amount(doc.grandTotal)),
    ),
    ...doc.lines.map((line, index) => {
      const vat = vatOf(line.net, line.vatRate);
      return el(
        'cac:InvoiceLine',
        null,
        el('cbc:ID', null, String(index + 1)),
        el('cbc:InvoicedQuantity', { unitCode: 'PCE' }, line.quantity.toFixed(6)),
        el('cbc:LineExtensionAmount', currency, amount(line.net)),
        el(
          'cac:TaxTotal',
          null,
          el('cbc:TaxAmount', currency, amount(vat)),
          el('cbc:RoundingAmount', currency, amount(line.net + vat)),
        ),
        el(
          'cac:Item',
          null,
          el('cbc:Name', null, line.name),
          taxCategory('cac:ClassifiedTaxCategory', line.vatRate, false),
        ),
        el('cac:Price', null, el('cbc:PriceAmount', currency, unitPrice(line.net, line.quantity))),
      );
    }),
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n${render(root, 0)}\n`;
}
