import { BUSINESS_TIMEZONE, toDecimalString } from '@rawasi/shared';
import type { SigningCertificate } from './certificate';
import type { DocumentSubmission } from './fatoora';
import { stamp, type Stamped } from './stamp';
import {
  FIRST_PREVIOUS_HASH,
  buildUbl,
  type NationalAddress,
  type ZatcaDocument,
  type ZatcaDocumentType,
  type ZatcaParty,
} from './ubl';

/** What signs a unit's documents: its key and ZATCA's certificate for it. */
export interface UnitKeys {
  privateKeyPem: string;
  certificate: SigningCertificate;
}

/** UNTDID 4461 codes for `paymentMeans`. */
export const ZATCA_PAYMENT_MEANS = {
  notDefined: '1',
  cash: '10',
  creditTransfer: '30',
  bankCard: '48',
} as const;

const DIGITS = (count: number) => new RegExp(`^\\d{${count}}$`);

/**
 * A Saudi national address, or null when a part is missing or malformed: then the document cannot
 * be a standard one.
 */
export function nationalAddress(
  parts: Partial<Record<keyof NationalAddress, string | null | undefined>>,
): NationalAddress | null {
  const value = {
    street: parts.street?.trim() ?? '',
    buildingNumber: parts.buildingNumber?.trim() ?? '',
    additionalNumber: parts.additionalNumber?.trim() ?? '',
    district: parts.district?.trim() ?? '',
    city: parts.city?.trim() ?? '',
    postalCode: parts.postalCode?.trim() ?? '',
    country: (parts.country?.trim() || 'SA').toUpperCase(),
  };
  if (!value.street || !value.district || !value.city) return null;
  if (
    !DIGITS(4).test(value.buildingNumber) ||
    !DIGITS(4).test(value.additionalNumber) ||
    !DIGITS(5).test(value.postalCode)
  ) {
    return null;
  }
  return value;
}

/** What the seller's legal details miss before a document can be signed: field names. */
export function sellerGaps(seller: {
  name: string;
  vatNumber: string;
  crNumber: string;
  address: NationalAddress | null;
}): string[] {
  const gaps: string[] = [];
  if (!seller.name.trim()) gaps.push('legalName');
  if (!/^3\d{13}3$/.test(seller.vatNumber.trim())) gaps.push('vatNumber');
  if (!seller.crNumber.trim()) gaps.push('commercialRegistration');
  if (!seller.address) gaps.push('address');
  return gaps;
}

/**
 * A business with a VAT number and a full national address gets a standard document, cleared
 * before it is handed over; anyone else a simplified one, reported.
 */
export function documentTypeFor(buyer: ZatcaParty | null): ZatcaDocumentType {
  return buyer?.vatNumber && buyer.address ? 'STANDARD' : 'SIMPLIFIED';
}

/**
 * The counter and previous-invoice hash of a unit's next document, from its last one. Read them in
 * the transaction that issues the document, so two documents never claim the same predecessor. A
 * unit's first signed document starts the chain from ZATCA's seed hash; the counter carries on.
 */
export function nextInChain(previous: { counter: number; invoiceHash: string | null } | null): {
  counter: number;
  previousHash: string;
} {
  return {
    counter: (previous?.counter ?? 0) + 1,
    previousHash: previous?.invoiceHash ?? FIRST_PREVIOUS_HASH,
  };
}

const clockFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** `YYYY-MM-DD` and `HH:mm:ss` in Riyadh: a document's issue date and time. */
export function riyadhClock(instant: Date): { date: string; time: string } {
  const parts = Object.fromEntries(
    clockFormat.formatToParts(instant).map((part) => [part.type, part.value]),
  ) as Record<string, string>;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
  };
}

/** The document, built, signed and stamped: keep `xml`, `invoiceHash` and `qr` with it. */
export function signDocument(doc: ZatcaDocument, keys: UnitKeys): Stamped {
  const timestamp = `${doc.issueDate}T${doc.issueTime}`;
  return stamp({
    xml: buildUbl(doc),
    privateKeyPem: keys.privateKeyPem,
    certificate: keys.certificate,
    simplified: doc.type === 'SIMPLIFIED',
    qr: {
      sellerName: doc.seller.name,
      vatNumber: doc.seller.vatNumber,
      timestamp,
      total: toDecimalString(doc.grandTotal),
      vat: toDecimalString(doc.vatTotal),
    },
    signingTime: timestamp,
  });
}

/** What ZATCA is sent for a signed document. */
export function submissionOf(
  signed: { xml: string; invoiceHash: string },
  uuid: string,
): DocumentSubmission {
  return {
    invoiceHash: signed.invoiceHash,
    uuid,
    invoice: Buffer.from(signed.xml, 'utf8').toString('base64'),
  };
}

/** The QR inside a document's XML: ZATCA's own after clearance. */
export function qrFromXml(xml: string): string | null {
  const match =
    /<cbc:ID>QR<\/cbc:ID>\s*<cac:Attachment>\s*<cbc:EmbeddedDocumentBinaryObject[^>]*>([^<]+)</.exec(
      xml,
    );
  return match?.[1]?.trim() ?? null;
}
