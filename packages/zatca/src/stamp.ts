import { createHash, createPrivateKey, sign } from 'node:crypto';
import type { SigningCertificate } from './certificate';
import { QR_PLACEHOLDER, SIGNATURE_PLACEHOLDER } from './ubl';

/**
 * The cryptographic stamp: the invoice hash, the ECDSA signature, the XAdES properties and the
 * nine-tag QR, written into `buildUbl`'s XML.
 *
 * Each step follows ZATCA's own SDK, which the tests are pinned to: the hash is of the canonical
 * invoice without the extensions, the signature block and the QR; the signature is over that
 * hash's bytes; the certificate and signed-properties digests are Base64 of a hex digest, as the
 * SDK writes them.
 */

export interface StampInput {
  /** `buildUbl`'s output. */
  xml: string;
  privateKeyPem: string;
  certificate: SigningCertificate;
  /** Simplified documents carry ZATCA's signature on the certificate as QR tag 9. */
  simplified: boolean;
  /** QR tags 1–5. */
  qr: { sellerName: string; vatNumber: string; timestamp: string; total: string; vat: string };
  /** `YYYY-MM-DDTHH:mm:ss`: XAdES's signing time. */
  signingTime: string;
}

export interface Stamped {
  xml: string;
  /** Base64 SHA-256 of the canonical invoice: the next document's PIH. */
  invoiceHash: string;
  /** Base64 TLV: what the printed QR code holds. */
  qr: string;
}

const DECLARATION = /^<\?xml[^>]*\?>\n/;

/**
 * The canonical invoice the hash is taken of: no declaration, nothing after the root, and without
 * the extensions, the `cac:Signature` and the QR reference; their surrounding whitespace stays, as
 * canonicalisation keeps it.
 */
export function canonicalForHash(xml: string): string {
  let body = xml.replace(DECLARATION, '');
  body = body.slice(0, body.lastIndexOf('</Invoice>') + '</Invoice>'.length);
  body = removeElement(body, '<ext:UBLExtensions>', '</ext:UBLExtensions>');
  body = removeElement(body, '<cac:Signature>', '</cac:Signature>');
  body = removeQrReference(body);
  return body.replace(SIGNATURE_PLACEHOLDER, '').replace(QR_PLACEHOLDER, '');
}

function removeElement(xml: string, open: string, close: string): string {
  const start = xml.indexOf(open);
  if (start < 0) return xml;
  const end = xml.indexOf(close, start) + close.length;
  return xml.slice(0, start) + xml.slice(end);
}

function removeQrReference(xml: string): string {
  const marker = '<cbc:ID>QR</cbc:ID>';
  const at = xml.indexOf(marker);
  if (at < 0) return xml;
  const open = '<cac:AdditionalDocumentReference>';
  const close = '</cac:AdditionalDocumentReference>';
  const start = xml.lastIndexOf(open, at);
  const end = xml.indexOf(close, at) + close.length;
  return xml.slice(0, start) + xml.slice(end);
}

/** The invoice hash: Base64 SHA-256 of the canonical invoice. */
export function invoiceHashOf(xml: string): string {
  return createHash('sha256').update(canonicalForHash(xml), 'utf8').digest('base64');
}

function tlv(tag: number, value: Buffer): Buffer {
  if (value.length > 255) {
    throw new Error(`QR tag ${tag} is ${value.length} bytes; the maximum is 255.`);
  }
  return Buffer.concat([Buffer.from([tag, value.length]), value]);
}

function signedProperties(
  certificate: SigningCertificate,
  signingTime: string,
  indent: string,
): string {
  const i = (n: number) => indent + '    '.repeat(n);
  return [
    `<xades:SignedProperties Id="xadesSignedProperties">`,
    `${i(1)}<xades:SignedSignatureProperties>`,
    `${i(2)}<xades:SigningTime>${signingTime}</xades:SigningTime>`,
    `${i(2)}<xades:SigningCertificate>`,
    `${i(3)}<xades:Cert>`,
    `${i(4)}<xades:CertDigest>`,
    // Self-closed: ZATCA re-serialises this element before hashing it, and so writes it.
    `${i(5)}<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>`,
    `${i(5)}<ds:DigestValue>${certificate.hash}</ds:DigestValue>`,
    `${i(4)}</xades:CertDigest>`,
    `${i(4)}<xades:IssuerSerial>`,
    `${i(5)}<ds:X509IssuerName>${certificate.issuer}</ds:X509IssuerName>`,
    `${i(5)}<ds:X509SerialNumber>${certificate.serialNumber}</ds:X509SerialNumber>`,
    `${i(4)}</xades:IssuerSerial>`,
    `${i(3)}</xades:Cert>`,
    `${i(2)}</xades:SigningCertificate>`,
    `${i(1)}</xades:SignedSignatureProperties>`,
    `${indent}</xades:SignedProperties>`,
  ].join('\n');
}

/**
 * The digest of the signed properties, ZATCA's way: their text exactly as it sits in the
 * document, with the `xades` and `ds` namespaces declared on the elements that use them.
 */
export function signedPropertiesHash(documentText: string): string {
  const start = documentText.indexOf('<xades:SignedProperties');
  const end =
    documentText.indexOf('</xades:SignedProperties>') + '</xades:SignedProperties>'.length;
  const canonical = documentText
    .slice(start, end)
    .replace(
      '<xades:SignedProperties ',
      '<xades:SignedProperties xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" ',
    )
    .replace(/<ds:(\w+)/g, '<ds:$1 xmlns:ds="http://www.w3.org/2000/09/xmldsig#"');
  return Buffer.from(createHash('sha256').update(canonical, 'utf8').digest('hex'), 'utf8').toString(
    'base64',
  );
}

const PROPERTIES_DIGEST = '<!--properties-digest-->';

function extensions(input: {
  invoiceHash: string;
  signature: string;
  certificate: SigningCertificate;
  signingTime: string;
}): string {
  const base = '    ';
  const i = (n: number) => base + '    '.repeat(n);
  // The digest is of this same text (`signedPropertiesHash`), so both use one indent.
  const propertiesIndent = i(8);
  const block = [
    `<ext:UBLExtensions>`,
    `${i(1)}<ext:UBLExtension>`,
    `${i(2)}<ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI>`,
    `${i(2)}<ext:ExtensionContent>`,
    `${i(3)}<sig:UBLDocumentSignatures xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2" xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2">`,
    `${i(4)}<sac:SignatureInformation>`,
    `${i(5)}<cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID>`,
    `${i(5)}<sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID>`,
    `${i(5)}<ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#" Id="signature">`,
    `${i(6)}<ds:SignedInfo>`,
    `${i(7)}<ds:CanonicalizationMethod Algorithm="http://www.w3.org/2006/12/xml-c14n11"></ds:CanonicalizationMethod>`,
    `${i(7)}<ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256"></ds:SignatureMethod>`,
    `${i(7)}<ds:Reference Id="invoiceSignedData" URI="">`,
    `${i(8)}<ds:Transforms>`,
    `${i(9)}<ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116">`,
    `${i(10)}<ds:XPath>not(//ancestor-or-self::ext:UBLExtensions)</ds:XPath>`,
    `${i(9)}</ds:Transform>`,
    `${i(9)}<ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116">`,
    `${i(10)}<ds:XPath>not(//ancestor-or-self::cac:Signature)</ds:XPath>`,
    `${i(9)}</ds:Transform>`,
    `${i(9)}<ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116">`,
    `${i(10)}<ds:XPath>not(//ancestor-or-self::cac:AdditionalDocumentReference[cbc:ID='QR'])</ds:XPath>`,
    `${i(9)}</ds:Transform>`,
    `${i(9)}<ds:Transform Algorithm="http://www.w3.org/2006/12/xml-c14n11"></ds:Transform>`,
    `${i(8)}</ds:Transforms>`,
    `${i(8)}<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>`,
    `${i(8)}<ds:DigestValue>${input.invoiceHash}</ds:DigestValue>`,
    `${i(7)}</ds:Reference>`,
    `${i(7)}<ds:Reference Type="http://www.w3.org/2000/09/xmldsig#SignatureProperties" URI="#xadesSignedProperties">`,
    `${i(8)}<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>`,
    `${i(8)}<ds:DigestValue>${PROPERTIES_DIGEST}</ds:DigestValue>`,
    `${i(7)}</ds:Reference>`,
    `${i(6)}</ds:SignedInfo>`,
    `${i(6)}<ds:SignatureValue>${input.signature}</ds:SignatureValue>`,
    `${i(6)}<ds:KeyInfo>`,
    `${i(7)}<ds:X509Data>`,
    `${i(8)}<ds:X509Certificate>${input.certificate.base64}</ds:X509Certificate>`,
    `${i(7)}</ds:X509Data>`,
    `${i(6)}</ds:KeyInfo>`,
    `${i(6)}<ds:Object>`,
    `${i(7)}<xades:QualifyingProperties xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" Target="signature">`,
    `${i(8)}${signedProperties(input.certificate, input.signingTime, propertiesIndent)}`,
    `${i(7)}</xades:QualifyingProperties>`,
    `${i(6)}</ds:Object>`,
    `${i(5)}</ds:Signature>`,
    `${i(4)}</sac:SignatureInformation>`,
    `${i(3)}</sig:UBLDocumentSignatures>`,
    `${i(2)}</ext:ExtensionContent>`,
    `${i(1)}</ext:UBLExtension>`,
    `${base}</ext:UBLExtensions>`,
  ].join('\n');
  return block.replace(PROPERTIES_DIGEST, signedPropertiesHash(block));
}

/**
 * The QR the document carries: tags 1–5, then the hash, the signature, the public key and (on a
 * simplified document only) ZATCA's signature on the certificate.
 */
export function stampQr(input: {
  qr: StampInput['qr'];
  invoiceHash: string;
  signature: string;
  certificate: SigningCertificate;
  simplified: boolean;
}): string {
  const { qr } = input;
  const utf = (value: string) => Buffer.from(value, 'utf8');
  return Buffer.concat([
    tlv(1, utf(qr.sellerName)),
    tlv(2, utf(qr.vatNumber)),
    tlv(3, utf(qr.timestamp)),
    tlv(4, utf(qr.total)),
    tlv(5, utf(qr.vat)),
    tlv(6, utf(input.invoiceHash)),
    tlv(7, utf(input.signature)),
    tlv(8, input.certificate.publicKey),
    ...(input.simplified ? [tlv(9, input.certificate.signature)] : []),
  ]).toString('base64');
}

/** Hashes, signs and writes the signature block and the QR into `buildUbl`'s XML. */
export function stamp(input: StampInput): Stamped {
  const invoiceHash = invoiceHashOf(input.xml);
  const signature = sign(
    'sha256',
    Buffer.from(invoiceHash, 'base64'),
    createPrivateKey(input.privateKeyPem),
  ).toString('base64');
  const qr = stampQr({
    qr: input.qr,
    invoiceHash,
    signature,
    certificate: input.certificate,
    simplified: input.simplified,
  });

  const qrReference = [
    '<cac:AdditionalDocumentReference>',
    '        <cbc:ID>QR</cbc:ID>',
    '        <cac:Attachment>',
    `            <cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${qr}</cbc:EmbeddedDocumentBinaryObject>`,
    '        </cac:Attachment>',
    '    </cac:AdditionalDocumentReference>',
  ].join('\n');

  const xml = input.xml
    .replace(
      SIGNATURE_PLACEHOLDER,
      extensions({
        invoiceHash,
        signature,
        certificate: input.certificate,
        signingTime: input.signingTime,
      }),
    )
    .replace(QR_PLACEHOLDER, qrReference);

  return { xml, invoiceHash, qr };
}
