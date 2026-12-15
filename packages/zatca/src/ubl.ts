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
  /**
   * The buyer's other identifier, by ZATCA's scheme: `NAT` a citizen's national ID (required with
   * `VATEX-SA-EDU` and `VATEX-SA-HEA`), `IQA` an iqama, `TIN`, `CRN`, `PAS` a passport.
   */
  identification?: { scheme: string; id: string } | null;
}

export interface ZatcaSeller extends ZatcaParty {
  vatNumber: string;
  crNumber: string;
  address: NationalAddress;
}

/** UNCL 5305: `S` standard rated, `Z` zero rated, `E` exempt, `O` out of scope. */
export const ZATCA_VAT_CATEGORIES = ['S', 'Z', 'E', 'O'] as const;
export type ZatcaVatCategory = (typeof ZATCA_VAT_CATEGORIES)[number];
export type ZatcaUntaxedCategory = Exclude<ZatcaVatCategory, 'S'>;

/**
 * ZATCA's reasons for a line that carries no VAT: each code's category and the text a document
 * carries with it. `VATEX-SA-OOS` takes its reason as free text.
 */
export const ZATCA_EXEMPTION_REASONS: Record<
  string,
  { category: ZatcaUntaxedCategory; text: string | null }
> = {
  'VATEX-SA-29': {
    category: 'E',
    text: 'Financial services mentioned in Article 29 of the VAT Regulations',
  },
  'VATEX-SA-29-7': {
    category: 'E',
    text: 'Life insurance services mentioned in Article 29 of the VAT Regulations',
  },
  'VATEX-SA-30': {
    category: 'E',
    text: 'Real estate transactions mentioned in Article 30 of the VAT Regulations',
  },
  'VATEX-SA-32': { category: 'Z', text: 'Export of goods' },
  'VATEX-SA-33': { category: 'Z', text: 'Export of services' },
  'VATEX-SA-34-1': { category: 'Z', text: 'The international transport of Goods' },
  'VATEX-SA-34-2': { category: 'Z', text: 'international transport of passengers' },
  'VATEX-SA-34-3': {
    category: 'Z',
    text: 'services directly connected and incidental to a Supply of international passenger transport',
  },
  'VATEX-SA-34-4': { category: 'Z', text: 'Supply of a qualifying means of transport' },
  'VATEX-SA-34-5': {
    category: 'Z',
    text: 'Any services relating to Goods or passenger transportation, as defined in article twenty five of these Regulations',
  },
  'VATEX-SA-35': { category: 'Z', text: 'Medicines and medical equipment' },
  'VATEX-SA-36': { category: 'Z', text: 'Qualifying metals' },
  'VATEX-SA-EDU': { category: 'Z', text: 'Private education to citizen' },
  'VATEX-SA-HEA': { category: 'Z', text: 'Private healthcare to citizen' },
  'VATEX-SA-MLTRY': { category: 'Z', text: 'supply of qualified military goods' },
  'VATEX-SA-OOS': { category: 'O', text: null },
};

/** Why a category carries no VAT: ZATCA's code, and its text (free text for `VATEX-SA-OOS`). */
export interface ZatcaExemption {
  code: string;
  /** Left out: ZATCA's own text for the code. Required for `VATEX-SA-OOS` and codes not listed. */
  reason?: string;
}

export interface ZatcaLine {
  name: string;
  quantity: number;
  /** Halalas, VAT excluded. */
  net: number;
  /** Per cent: 15 when standard rated, 0 otherwise. */
  vatRate: number;
  /** `S` when left out. Lines of `Z`, `E` or `O` need the document's `exemptions` for it. */
  vatCategory?: ZatcaVatCategory;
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
  /**
   * Why each untaxed category on the lines carries no VAT, one reason per category: a document's
   * exempt lines share one reason, so lines with two different reasons go on two documents.
   */
  exemptions?: Partial<Record<ZatcaUntaxedCategory, ZatcaExemption>>;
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

const categoryOf = (line: Pick<ZatcaLine, 'vatCategory'>): ZatcaVatCategory =>
  line.vatCategory ?? 'S';

/** The lines by category, in the order the document lists them: S, Z, E, O. */
function byCategory<T extends Pick<ZatcaLine, 'vatCategory'>>(
  lines: T[],
): [ZatcaVatCategory, T[]][] {
  return ZATCA_VAT_CATEGORIES.map(
    (category) =>
      [category, lines.filter((line) => categoryOf(line) === category)] as [ZatcaVatCategory, T[]],
  ).filter(([, members]) => members.length > 0);
}

/**
 * The totals ZATCA checks a document against, in halalas: the lines' sum, the VAT on the
 * standard-rated ones at their rate (half up), and the two together. Use them for `vatTotal` and
 * `grandTotal`, and print the same figures on the invoice.
 */
export function zatcaTotals(lines: Pick<ZatcaLine, 'net' | 'vatRate' | 'vatCategory'>[]): {
  net: number;
  vatTotal: number;
  grandTotal: number;
} {
  const net = lines.reduce((sum, line) => sum + line.net, 0);
  const standard = lines.filter((line) => categoryOf(line) === 'S');
  const taxable = standard.reduce((sum, line) => sum + line.net, 0);
  const vatTotal = standard.length > 0 ? vatOf(taxable, standard[0]!.vatRate) : 0;
  return { net, vatTotal, grandTotal: net + vatTotal };
}

/** The reason a document gives for an untaxed category, its text filled in from ZATCA's list. */
function exemptionOf(
  doc: ZatcaDocument,
  category: ZatcaUntaxedCategory,
): { code: string; reason: string } {
  const exemption = doc.exemptions?.[category];
  if (!exemption) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      `Lines of VAT category ${category} need the reason: exemptions.${category} with ZATCA's code.`,
      { category },
    );
  }
  // ZATCA takes a code outside its list with a warning (BR-KSA-CL-04): refused here instead.
  const known = ZATCA_EXEMPTION_REASONS[exemption.code];
  if (!known || known.category !== category) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      known
        ? `${exemption.code} is a reason for category ${known.category}, not ${category}.`
        : `${exemption.code} is not one of ZATCA's exemption reason codes.`,
      { category, code: exemption.code },
    );
  }
  const reason = exemption.reason?.trim() || known.text;
  if (!reason) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      `${exemption.code} takes its reason as text: exemptions.${category}.reason.`,
      { category, code: exemption.code },
    );
  }
  return { code: exemption.code, reason };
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
  const identification = seller
    ? value.crNumber
      ? { scheme: 'CRN', id: value.crNumber }
      : null
    : (value.identification ?? null);
  return el(
    'cac:Party',
    null,
    identification
      ? el(
          'cac:PartyIdentification',
          null,
          el('cbc:ID', { schemeID: identification.scheme }, identification.id),
        )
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

function taxCategory(
  tag: string,
  category: ZatcaVatCategory,
  rate: number,
  scheme: boolean,
  exemption: { code: string; reason: string } | null = null,
): El {
  return el(
    tag,
    null,
    el('cbc:ID', scheme ? { schemeID: 'UN/ECE 5305', schemeAgencyID: '6' } : null, category),
    el('cbc:Percent', null, rate.toFixed(2)),
    exemption ? el('cbc:TaxExemptionReasonCode', null, exemption.code) : null,
    exemption ? el('cbc:TaxExemptionReason', null, exemption.reason) : null,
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
 * What would be signed wrong is refused here: standard-rated lines at one rate above zero, every
 * other category at zero with its reason, and no VAT without a standard-rated line.
 */
function assertSupported(doc: ZatcaDocument): void {
  if (doc.lines.length === 0) {
    throw new ZatcaError('ZATCA_DOCUMENT_INVALID', 'A document needs at least one line.');
  }
  for (const line of doc.lines) {
    if (!ZATCA_VAT_CATEGORIES.includes(categoryOf(line))) {
      throw new ZatcaError(
        'ZATCA_DOCUMENT_INVALID',
        `Unknown VAT category: ${String(line.vatCategory)}.`,
      );
    }
  }
  const standardRates = new Set(
    doc.lines.filter((line) => categoryOf(line) === 'S').map((line) => line.vatRate),
  );
  const [rate] = standardRates;
  if (standardRates.size > 1 || (rate !== undefined && !(rate > 0))) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      'Standard-rated lines carry one VAT rate above zero; a line without VAT goes in category Z, E or O.',
    );
  }
  if (doc.lines.some((line) => categoryOf(line) !== 'S' && line.vatRate !== 0)) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      'Lines of category Z, E or O carry a VAT rate of 0.',
    );
  }
  if (rate === undefined && doc.vatTotal !== 0) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      'A document with no standard-rated line charges no VAT.',
    );
  }
  for (const [category] of byCategory(doc.lines)) {
    if (category !== 'S') exemptionOf(doc, category);
  }
  // BR-KSA-49: education and healthcare to a citizen name the buyer by national ID.
  const citizenOnly = doc.exemptions?.Z?.code;
  if (
    (citizenOnly === 'VATEX-SA-EDU' || citizenOnly === 'VATEX-SA-HEA') &&
    doc.lines.some((line) => categoryOf(line) === 'Z') &&
    doc.buyer?.identification?.scheme !== 'NAT'
  ) {
    throw new ZatcaError(
      'ZATCA_DOCUMENT_INVALID',
      `${citizenOnly} is for a citizen: the buyer needs identification with scheme NAT (the national ID).`,
      { code: citizenOnly },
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
      ...byCategory(doc.lines).map(([category, members]) =>
        el(
          'cac:TaxSubtotal',
          null,
          el(
            'cbc:TaxableAmount',
            currency,
            amount(members.reduce((sum, line) => sum + line.net, 0)),
          ),
          el('cbc:TaxAmount', currency, amount(category === 'S' ? doc.vatTotal : 0)),
          taxCategory(
            'cac:TaxCategory',
            category,
            members[0]!.vatRate,
            true,
            category === 'S' ? null : exemptionOf(doc, category),
          ),
        ),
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
          taxCategory('cac:ClassifiedTaxCategory', categoryOf(line), line.vatRate, false),
        ),
        el('cac:Price', null, el('cbc:PriceAmount', currency, unitPrice(line.net, line.quantity))),
      );
    }),
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n${render(root, 0)}\n`;
}
