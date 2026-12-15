import { createPrivateKey, createPublicKey, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { oidText, parse } from '../asn1';
import { certificateFromToken, readCertificate } from '../certificate';
import { ZATCA_ENVIRONMENTS, buildCsr, generatePrivateKey } from '../csr';
import {
  ZATCA_PAYMENT_MEANS,
  documentTypeFor,
  nationalAddress,
  nextInChain,
  qrFromXml,
  riyadhClock,
  sellerGaps,
  signDocument,
  submissionOf,
} from '../documents';
import { ZatcaError } from '../errors';
import { sampleSeller } from '../onboarding';
import { SAMPLE_KINDS, sampleDocument } from '../samples';
import { canonicalForHash, invoiceHashOf, signedPropertiesHash } from '../stamp';
import { FIRST_PREVIOUS_HASH, buildUbl, zatcaTotals, type ZatcaDocument } from '../ubl';
import { SDK_CERT, SDK_KEY, SELLER } from './fixtures';

/**
 * The expected hashes are what ZATCA's own SDK (3.0.8, `fatoora -generateHash`) computes for these
 * exact documents. The key and certificate are the SDK's published dummies, for tests only.
 */
const SDK_HASHES: Record<string, string> = {
  STANDARD_INVOICE: 'TxGw4lkFOK4jfll1RjR5S8ICnOllY1+yH1Ru3CQScuI=',
  SIMPLIFIED_INVOICE: 'lJojoTzJ57KMCWzoatIQrXmYp/d0xHRqxHSrB1TIHBk=',
  STANDARD_CREDIT_NOTE: 'CMudkVATdLAy19uGLkoeDSQ7oKfabP45IAN90DJXf/U=',
  SIMPLIFIED_CREDIT_NOTE: 'nG/9FMFss/uzW/wGjuXg3G94g1I5L9M13qnV9LsHm0s=',
};

const certificate = readCertificate(SDK_CERT);
const keys = { privateKeyPem: SDK_KEY, certificate };

function samples() {
  let previousHash = FIRST_PREVIOUS_HASH;
  return SAMPLE_KINDS.map((kind, index) => {
    const doc = sampleDocument(kind, {
      seller: SELLER,
      number: `SME${String(index + 1).padStart(5, '0')}`,
      uuid: `3cf5ee18-ee25-44ea-a444-2c37ba7f28b${index}`,
      counter: index + 1,
      previousHash,
      issueDate: '2026-11-30',
      issueTime: '10:15:00',
    });
    const stamped = signDocument(doc, keys);
    previousHash = stamped.invoiceHash;
    return { kind, doc, stamped };
  });
}

describe('the invoice hash', () => {
  it('matches ZATCA’s SDK for every sample, chained', () => {
    // The debit notes, added after the SDK run, chain on after these four.
    for (const { kind, stamped } of samples().filter(({ kind }) => kind in SDK_HASHES)) {
      expect(stamped.invoiceHash, kind).toBe(SDK_HASHES[kind]);
    }
  });

  it('is the same before and after the stamp is written in', () => {
    for (const { doc, stamped } of samples()) {
      expect(invoiceHashOf(stamped.xml)).toBe(invoiceHashOf(buildUbl(doc)));
    }
  });

  it('leaves out the extensions, the signature block and the QR', () => {
    const canonical = canonicalForHash(samples()[1]!.stamped.xml);
    expect(canonical).not.toContain('UBLExtensions>');
    expect(canonical).not.toContain('<cac:Signature>');
    expect(canonical).not.toContain('<cbc:ID>QR</cbc:ID>');
    expect(canonical.startsWith('<Invoice ')).toBe(true);
  });

  it('writes debit notes as 383 and credit notes as 381, with the invoice they correct and why', () => {
    const byKind = Object.fromEntries(samples().map(({ kind, doc }) => [kind, buildUbl(doc)]));
    for (const kind of ['STANDARD_DEBIT_NOTE', 'SIMPLIFIED_DEBIT_NOTE']) {
      expect(byKind[kind]).toMatch(
        /<cbc:InvoiceTypeCode name="0[12]00000">383<\/cbc:InvoiceTypeCode>/,
      );
      expect(byKind[kind]).toMatch(
        /<cac:BillingReference>\s*<cac:InvoiceDocumentReference>\s*<cbc:ID>SAMPLE-INV-1<\/cbc:ID>/,
      );
      expect(byKind[kind]).toContain('<cbc:InstructionNote>Price adjustment</cbc:InstructionNote>');
    }
    expect(byKind.STANDARD_CREDIT_NOTE).toContain('>381</cbc:InvoiceTypeCode>');
    expect(byKind.SIMPLIFIED_INVOICE).toContain('>388</cbc:InvoiceTypeCode>');
  });

  it('writes attributes in canonical order', () => {
    expect(samples()[0]!.stamped.xml).toContain(
      '<cbc:ID schemeAgencyID="6" schemeID="UN/ECE 5305">S</cbc:ID>',
    );
  });

  it('escapes what it is given, so a name cannot break the XML', () => {
    const doc = samples()[1]!.doc;
    const xml = buildUbl({ ...doc, seller: { ...doc.seller, name: 'A & B <Trading>' } });
    expect(xml).toContain('<cbc:RegistrationName>A &amp; B &lt;Trading&gt;</cbc:RegistrationName>');
  });
});

describe('what the builder refuses rather than signing wrong', () => {
  const base = (): ZatcaDocument => samples()[1]!.doc;

  it('a document without lines', () => {
    expect(() => buildUbl({ ...base(), lines: [] })).toThrow(ZatcaError);
  });

  it('a standard-rated line without a rate, or two standard rates', () => {
    const doc = base();
    expect(() =>
      buildUbl({ ...doc, lines: doc.lines.map((line) => ({ ...line, vatRate: 0 })) }),
    ).toThrow('one VAT rate above zero');
    expect(() =>
      buildUbl({ ...doc, lines: [doc.lines[0]!, { ...doc.lines[1]!, vatRate: 5 }] }),
    ).toThrow(expect.objectContaining({ code: 'ZATCA_DOCUMENT_INVALID' }));
  });
});

describe('the signature', () => {
  it('signs the hash bytes with the key, verifiable with the certificate', () => {
    const { stamped } = samples()[1]!;
    const value = /<ds:SignatureValue>([^<]+)</.exec(stamped.xml)![1]!;
    const publicKey = createPublicKey({ key: certificate.publicKey, format: 'der', type: 'spki' });
    expect(
      verify(
        'sha256',
        Buffer.from(stamped.invoiceHash, 'base64'),
        publicKey,
        Buffer.from(value, 'base64'),
      ),
    ).toBe(true);
  });

  it('digests the signed properties as they sit in the document, the SDK’s way', () => {
    const { stamped } = samples()[1]!;
    const digests = [...stamped.xml.matchAll(/<ds:DigestValue>([^<]+)</g)].map((match) => match[1]);
    // [invoice hash, signed properties, certificate]
    expect(digests[1]).toBe(signedPropertiesHash(stamped.xml));
    expect(stamped.xml).toContain(
      '<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>',
    );
  });

  it('reads the certificate as XAdES names it, and the VAT number it was issued for', () => {
    expect(certificate.issuer).toBe('CN=TSZEINVOICE-SubCA-1, DC=extgazt, DC=gov, DC=local');
    expect(certificate.serialNumber).toMatch(/^\d+$/);
    expect(certificate.vatNumber).toBe('312345678900003');
    expect(certificate.notAfter.toISOString()).toBe('2024-04-18T20:49:09.000Z');
    expect(certificateFromToken(Buffer.from(SDK_CERT).toString('base64'))).toBe(SDK_CERT);
    const pem = `-----BEGIN CERTIFICATE-----\n${SDK_CERT.match(/.{1,64}/g)!.join('\n')}\n-----END CERTIFICATE-----\n`;
    expect(readCertificate(pem).hash).toBe(certificate.hash);
  });

  it('names the certificate’s VAT number on sandbox samples only', () => {
    const store = { ...SELLER, vatNumber: '311098666100003' };
    expect(sampleSeller('sandbox', store, certificate.vatNumber).vatNumber).toBe('312345678900003');
    expect(sampleSeller('simulation', store, certificate.vatNumber).vatNumber).toBe(
      '311098666100003',
    );
    expect(sampleSeller('production', store, certificate.vatNumber).vatNumber).toBe(
      '311098666100003',
    );
    expect(sampleSeller('sandbox', store, null)).toBe(store);
  });
});

describe('the QR', () => {
  function tags(qr: string): Map<number, Buffer> {
    const bytes = Buffer.from(qr, 'base64');
    const map = new Map<number, Buffer>();
    for (let at = 0; at < bytes.length;) {
      map.set(bytes[at]!, bytes.subarray(at + 2, at + 2 + bytes[at + 1]!));
      at += 2 + bytes[at + 1]!;
    }
    return map;
  }

  it('carries nine tags on a simplified document, eight on a standard one', () => {
    const [standard, simplified] = samples();
    expect([...tags(simplified!.stamped.qr).keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...tags(standard!.stamped.qr).keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const qr = tags(simplified!.stamped.qr);
    expect(qr.get(3)!.toString()).toBe('2026-11-30T10:15:00');
    expect(qr.get(4)!.toString()).toBe('129.19');
    expect(qr.get(5)!.toString()).toBe('16.85');
    expect(qr.get(6)!.toString()).toBe(SDK_HASHES.SIMPLIFIED_INVOICE);
    expect(qr.get(8)!.equals(certificate.publicKey)).toBe(true);
  });

  it('is read back from the XML, as ZATCA’s cleared document carries it', () => {
    const { stamped } = samples()[0]!;
    expect(qrFromXml(stamped.xml)).toBe(stamped.qr);
    expect(qrFromXml('<Invoice></Invoice>')).toBeNull();
  });
});

describe('the CSR', () => {
  it('is a signed request carrying the unit, the VAT number and the environment’s template', () => {
    const key = generatePrivateKey();
    const pem = Buffer.from(
      buildCsr(
        {
          environment: 'sandbox',
          vatNumber: '399999999900003',
          organizationName: 'Shop',
          organizationUnit: 'Riyadh Branch',
          commonName: 'Online store',
          serialNumber: '1-Rawasi|2-Rawasi|3-web-01',
          invoiceType: '1100',
          location: 'RRRD2929',
          industry: 'Retail',
        },
        key,
      ),
      'base64',
    ).toString('utf8');
    expect(pem).toMatch(/^-----BEGIN CERTIFICATE REQUEST-----\n/);
    const der = Buffer.from(pem.replace(/-----[^-]+-----|\n/g, ''), 'base64');
    const [info, algorithm, signature] = parse(der).children;
    expect(oidText(algorithm!.children[0]!.value)).toBe('1.2.840.10045.4.3.2');
    const publicKey = createPublicKey(createPrivateKey(key));
    expect(verify('sha256', info!.raw, publicKey, signature!.value.subarray(1))).toBe(true);
    const text = info!.raw.toString('latin1');
    for (const part of [
      'TSTZATCA-Code-Signing',
      '399999999900003',
      '1-Rawasi|2-Rawasi|3-web-01',
      'RRRD2929',
      'Online store',
    ]) {
      expect(text).toContain(part);
    }
    expect(ZATCA_ENVIRONMENTS).toEqual(['sandbox', 'simulation', 'production']);
  });
});

describe('money, addresses and the chain', () => {
  it('totals the lines and rounds VAT half up, in halalas', () => {
    expect(zatcaTotals(samples()[0]!.doc.lines)).toEqual({
      net: 11_234,
      vatTotal: 1_685,
      grandTotal: 12_919,
    });
    expect(zatcaTotals([{ net: 1_230, vatRate: 15 }]).vatTotal).toBe(185); // 1.845 → 1.85
    expect(zatcaTotals([{ net: 1_234, vatRate: 15 }]).vatTotal).toBe(185); // 1.851
  });

  it('writes a rounding amount when the payable total is not net plus VAT', () => {
    const doc = samples()[1]!.doc;
    const xml = buildUbl({ ...doc, grandTotal: doc.grandTotal + 1 });
    expect(xml).toContain(
      '<cbc:PayableRoundingAmount currencyID="SAR">0.01</cbc:PayableRoundingAmount>',
    );
    expect(buildUbl(doc)).not.toContain('PayableRoundingAmount');
  });

  it('takes a national address only when every part is there and well formed', () => {
    const full = {
      street: 'King Fahd',
      buildingNumber: '1234',
      additionalNumber: '5678',
      district: 'Olaya',
      city: 'Riyadh',
      postalCode: '12345',
    };
    expect(nationalAddress(full)?.country).toBe('SA');
    expect(nationalAddress({ ...full, buildingNumber: '12' })).toBeNull();
    expect(nationalAddress({ ...full, additionalNumber: '' })).toBeNull();
    expect(nationalAddress({ ...full, postalCode: '1234' })).toBeNull();
    expect(nationalAddress({ ...full, district: ' ' })).toBeNull();
  });

  it('names what the seller still needs', () => {
    expect(sellerGaps(SELLER)).toEqual([]);
    expect(sellerGaps({ name: '', vatNumber: '12', crNumber: '', address: null })).toEqual([
      'legalName',
      'vatNumber',
      'commercialRegistration',
      'address',
    ]);
  });

  it('clears a business with a VAT number and a full address, and reports everyone else', () => {
    const address = SELLER.address;
    expect(documentTypeFor({ name: 'Co', vatNumber: '399999999800003', address })).toBe('STANDARD');
    expect(documentTypeFor({ name: 'Co', vatNumber: null, address })).toBe('SIMPLIFIED');
    expect(documentTypeFor({ name: 'Co', vatNumber: '399999999800003', address: null })).toBe(
      'SIMPLIFIED',
    );
    expect(documentTypeFor(null)).toBe('SIMPLIFIED');
  });

  it('carries the chain on, from ZATCA’s seed for a unit’s first signed document', () => {
    expect(nextInChain(null)).toEqual({ counter: 1, previousHash: FIRST_PREVIOUS_HASH });
    expect(nextInChain({ counter: 41, invoiceHash: null })).toEqual({
      counter: 42,
      previousHash: FIRST_PREVIOUS_HASH,
    });
    expect(nextInChain({ counter: 7, invoiceHash: 'abc=' })).toEqual({
      counter: 8,
      previousHash: 'abc=',
    });
  });

  it('reads the clock in Riyadh, with seconds', () => {
    expect(riyadhClock(new Date('2026-11-30T21:30:05Z'))).toEqual({
      date: '2026-12-01',
      time: '00:30:05',
    });
  });

  it('submits the signed XML as Base64 with its hash and uuid', () => {
    const { stamped } = samples()[0]!;
    const submission = submissionOf(stamped, 'u-1');
    expect(submission).toEqual({
      invoiceHash: stamped.invoiceHash,
      uuid: 'u-1',
      invoice: Buffer.from(stamped.xml).toString('base64'),
    });
    expect(ZATCA_PAYMENT_MEANS.cash).toBe('10');
  });
});
