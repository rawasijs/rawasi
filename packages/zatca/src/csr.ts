import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { bits, context, oid, octets, printable, sequence, set, tlv, utf8 } from './asn1';

/**
 * The key and certificate signing request a solution unit (EGS) is onboarded with. The key is made
 * here and never leaves the server: ZATCA takes the CSR and signs it into the certificate the
 * invoices carry.
 */

/** In the order a unit goes through them: the developer portal, then simulation, then real. */
export const ZATCA_ENVIRONMENTS = ['sandbox', 'simulation', 'production'] as const;
export type ZatcaEnvironment = (typeof ZATCA_ENVIRONMENTS)[number];

/** The certificate template ZATCA issues against, per environment. */
const TEMPLATE: Record<ZatcaEnvironment, string> = {
  sandbox: 'TSTZATCA-Code-Signing',
  simulation: 'PREZATCA-Code-Signing',
  production: 'ZATCA-Code-Signing',
};

export interface CsrInput {
  environment: ZatcaEnvironment;
  /** The seller's VAT number: 15 digits, starting and ending with 3. */
  vatNumber: string;
  /** The taxpayer's legal name. */
  organizationName: string;
  /** The branch, or in a VAT group the member's TIN. */
  organizationUnit: string;
  /** A name for this unit, unique to the taxpayer. */
  commonName: string;
  /** `1-<solution>|2-<model>|3-<serial>`. */
  serialNumber: string;
  /** Four flags: standard, simplified, then two reserved. `1100` issues both. */
  invoiceType: string;
  /** Where the unit sits: the branch's address, short form. */
  location: string;
  industry: string;
}

/** A fresh secp256k1 key, as SEC1 PEM. */
export function generatePrivateKey(): string {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'secp256k1' });
  return privateKey.export({ type: 'sec1', format: 'pem' }) as string;
}

function name(pairs: [string, Buffer][]): Buffer {
  return sequence(...pairs.map(([type, value]) => set(sequence(oid(type), value))));
}

/** The CSR as ZATCA's `/compliance` takes it: the Base64 of its PEM text. */
export function buildCsr(input: CsrInput, privateKeyPem: string): string {
  const key = createPrivateKey(privateKeyPem);
  const publicKey = createPublicKey(key).export({ type: 'spki', format: 'der' });

  const subject = name([
    ['2.5.4.6', printable('SA')],
    ['2.5.4.11', utf8(input.organizationUnit)],
    ['2.5.4.10', utf8(input.organizationName)],
    ['2.5.4.3', utf8(input.commonName)],
  ]);

  const unit = name([
    ['2.5.4.4', utf8(input.serialNumber)], // SN
    ['0.9.2342.19200300.100.1.1', utf8(input.vatNumber)], // UID
    ['2.5.4.12', utf8(input.invoiceType)], // title
    ['2.5.4.26', utf8(input.location)], // registeredAddress
    ['2.5.4.15', utf8(input.industry)], // businessCategory
  ]);

  const extensions = sequence(
    sequence(oid('1.3.6.1.4.1.311.20.2'), octets(printable(TEMPLATE[input.environment]))),
    // subjectAltName: one directoryName, [4] explicit.
    sequence(oid('2.5.29.17'), octets(sequence(tlv(0xa4, unit)))),
  );

  const info = sequence(
    tlv(0x02, Buffer.from([0])),
    subject,
    publicKey,
    context(0, sequence(oid('1.2.840.113549.1.9.14'), set(extensions))),
  );

  const signature = sign('sha256', info, key);
  const der = sequence(info, sequence(oid('1.2.840.10045.4.3.2')), bits(signature));

  const body = der
    .toString('base64')
    .match(/.{1,64}/g)!
    .join('\n');
  const pem = `-----BEGIN CERTIFICATE REQUEST-----\n${body}\n-----END CERTIFICATE REQUEST-----\n`;
  return Buffer.from(pem, 'utf8').toString('base64');
}
