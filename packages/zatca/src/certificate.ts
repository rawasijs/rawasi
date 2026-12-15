import { X509Certificate, createHash } from 'node:crypto';
import { parse } from './asn1';

/**
 * ZATCA's certificate (the CSID) as the signature needs it. ZATCA hands it over as
 * `binarySecurityToken`: the Base64 of the certificate's own Base64 text. What goes into the XML is
 * that inner text, and every hash below is taken of it the way ZATCA's own SDK takes it.
 */
export interface SigningCertificate {
  /** The certificate's Base64 body: no PEM header, no line breaks. */
  base64: string;
  /** `CN=…, DC=…` in RFC 2253 order, as XAdES's `X509IssuerName` wants it. */
  issuer: string;
  /** Decimal. */
  serialNumber: string;
  /** The public key, SubjectPublicKeyInfo DER: QR tag 8. */
  publicKey: Buffer;
  /** ZATCA's signature on the certificate: QR tag 9. */
  signature: Buffer;
  notAfter: Date;
  /** Base64 of the hex SHA-256 of `base64`: XAdES's `CertDigest`, ZATCA's way. */
  hash: string;
  /** The VAT number the certificate was issued for (its `UID`), or null when it names none. */
  vatNumber: string | null;
}

const VAT_IN_CERTIFICATE = /UID=(3\d{13}3)\b/;
const VAT_IN_COMMON_NAME = /CN=[^\n,]*?(3\d{13}3)\b/;

/** The VAT number a certificate names: its `UID`, else the end of its `CN`. */
function certificateVat(certificate: X509Certificate): string | null {
  return (
    VAT_IN_CERTIFICATE.exec(certificate.subjectAltName ?? '')?.[1] ??
    VAT_IN_COMMON_NAME.exec(certificate.subject)?.[1] ??
    null
  );
}

/** `binarySecurityToken` → the certificate's Base64 body. */
export function certificateFromToken(token: string): string {
  return Buffer.from(token, 'base64').toString('utf8').replace(/\s+/g, '');
}

/** A bare Base64 body or a PEM. */
export function readCertificate(text: string): SigningCertificate {
  const base64 = text.replace(/-----(BEGIN|END) CERTIFICATE-----/g, '').replace(/\s+/g, '');
  const der = Buffer.from(base64, 'base64');
  const certificate = new X509Certificate(der);

  // Certificate ::= SEQUENCE { tbsCertificate, signatureAlgorithm, signatureValue BIT STRING }
  const signatureBits = parse(der).children[2]!.value;

  return {
    base64,
    issuer: certificate.issuer.split('\n').reverse().join(', '),
    serialNumber: BigInt(`0x${certificate.serialNumber}`).toString(10),
    publicKey: certificate.publicKey.export({ type: 'spki', format: 'der' }),
    signature: signatureBits.subarray(1),
    notAfter: new Date(certificate.validTo),
    hash: Buffer.from(createHash('sha256').update(base64, 'utf8').digest('hex'), 'utf8').toString(
      'base64',
    ),
    vatNumber: certificateVat(certificate),
  };
}
