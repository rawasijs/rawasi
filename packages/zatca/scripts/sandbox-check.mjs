/**
 * Runs the whole ZATCA path against the developer portal (sandbox), with no project and no
 * database: connect a unit with the portal's fixed OTP (key, CSR, compliance CSID, the six
 * samples, production CSID), then "test the connection" (the six samples cleared and reported),
 * then documents with every VAT category cleared or reported with the production CSID.
 *
 *   pnpm --filter @rawasi/zatca build && pnpm --filter @rawasi/zatca sandbox-check
 *
 * Uses ZATCA's own sample taxpayer (399999999900003), never a real one. Exits non-zero on any
 * failure.
 */
import { SecretBox } from '@rawasi/server';
import { randomUUID } from 'node:crypto';
import {
  FIRST_PREVIOUS_HASH,
  SANDBOX_OTP,
  ZatcaError,
  ZatcaUnit,
  riyadhClock,
  sampleSeller,
  signDocument,
  submissionOf,
  submitDocument,
  zatcaTotals,
} from '../dist/index.js';

const seller = {
  name: 'Maximum Speed Tech Supply LTD',
  vatNumber: '399999999900003',
  crNumber: '1010010000',
  address: {
    street: 'Prince Sultan',
    buildingNumber: '2322',
    additionalNumber: '1234',
    district: 'Al-Murabba',
    city: 'Riyadh',
    postalCode: '23333',
    country: 'SA',
  },
};

const records = new Map();
const unit = new ZatcaUnit({
  id: 'sandbox-check',
  store: {
    load: (id) => Promise.resolve(records.get(id) ?? null),
    save: (id, record) => Promise.resolve(void records.set(id, record)),
  },
  secrets: new SecretBox({ keys: { k1: SecretBox.generateKey() }, currentKeyId: 'k1' }),
});

const out = (line) => process.stdout.write(`${line}\n`);
const print = (title, rows) => {
  out(`\n${title}`);
  for (const row of rows) {
    out(`  ${row.passed ? 'PASS' : 'FAIL'}  ${row.kind}  ${row.status}`);
    for (const item of [...row.errors, ...row.warnings]) {
      out(`        ${item.type} ${item.code}: ${item.message}`);
    }
  }
};

try {
  await unit.configure(
    {
      environment: 'sandbox',
      unit: {
        organizationUnit: 'Riyadh Branch',
        commonName: 'TST-886431145-399999999900003',
        serial: 'ed22f1d8-e6a2-1118-9b58-d9a8f11e445f',
        location: 'RRRD2929',
        industry: 'Retail',
      },
    },
    seller,
  );
  const connected = await unit.connect(process.env.ZATCA_OTP ?? SANDBOX_OTP, seller);
  print('Compliance checks (compliance CSID)', connected.lastConnect.results);
  out(`\nProduction CSID issued; certificate valid to ${connected.certificateNotAfter}`);

  const tested = await unit.test(seller);
  const run = tested.runs.find((r) => r.environment === 'sandbox');
  print('Clearance and reporting (production CSID)', run.results);
  out(`\nSimulation can be chosen now: ${tested.allowedEnvironments.includes('simulation')}`);

  const signer = await unit.signer();
  const named = sampleSeller('sandbox', seller, signer.keys.certificate.vatNumber);
  const business = {
    name: 'شركة عميل تجريبي',
    vatNumber: '399999999800003',
    address: {
      street: 'صلاح الدين',
      buildingNumber: '1111',
      additionalNumber: '2222',
      district: 'المروج',
      city: 'الرياض',
      postalCode: '12222',
      country: 'SA',
    },
  };
  const citizen = {
    name: 'Noura Alqahtani',
    vatNumber: null,
    address: null,
    identification: { scheme: 'NAT', id: '1010101010' },
  };
  const clock = riyadhClock(new Date());
  const untaxed = (name, net, vatCategory) => ({ name, quantity: 1, net, vatRate: 0, vatCategory });
  const documents = [
    [
      'S, Z, E and O, simplified',
      'SIMPLIFIED',
      'INVOICE',
      null,
      [
        { name: 'Consulting', quantity: 1, net: 10_000, vatRate: 15 },
        untaxed('Medicine', 5_000, 'Z'),
        untaxed('Bank fee', 2_500, 'E'),
        untaxed('Government fee', 1_000, 'O'),
      ],
      {
        Z: { code: 'VATEX-SA-35' },
        E: { code: 'VATEX-SA-29' },
        O: { code: 'VATEX-SA-OOS', reason: 'Government fees collected on behalf of the authority' },
      },
    ],
    [
      'residential rent, exempt, standard',
      'STANDARD',
      'INVOICE',
      business,
      [untaxed('Residential rent', 300_000, 'E')],
      { E: { code: 'VATEX-SA-30' } },
    ],
    [
      'its credit note',
      'STANDARD',
      'CREDIT_NOTE',
      business,
      [untaxed('Residential rent, part refunded', 100_000, 'E')],
      { E: { code: 'VATEX-SA-30' } },
    ],
    [
      'education to a citizen',
      'SIMPLIFIED',
      'INVOICE',
      citizen,
      [untaxed('Tuition', 250_000, 'Z')],
      { Z: { code: 'VATEX-SA-EDU' } },
    ],
  ];
  out('\nVAT categories (production CSID)');
  let categoriesPassed = true;
  for (const [index, [title, type, kind, buyer, lines, exemptions]] of documents.entries()) {
    const totals = zatcaTotals(lines);
    const doc = {
      kind,
      type,
      number: `CAT-${index + 1}`,
      uuid: randomUUID(),
      counter: index + 1,
      previousHash: FIRST_PREVIOUS_HASH,
      issueDate: clock.date,
      issueTime: clock.time,
      currency: 'SAR',
      seller: named,
      buyer,
      corrects: kind === 'INVOICE' ? null : { number: 'CAT-2', reason: 'Lease ended early' },
      paymentMeans: '30',
      lines,
      exemptions,
      vatTotal: totals.vatTotal,
      grandTotal: totals.grandTotal,
    };
    const stamped = signDocument(doc, signer.keys);
    const sent = await submitDocument(signer.client, signer.credentials, {
      type,
      submission: submissionOf(stamped, doc.uuid),
    });
    const passed = sent.status !== 'REJECTED' && sent.result.warnings.length === 0;
    categoriesPassed &&= passed;
    out(`  ${passed ? 'PASS' : 'FAIL'}  ${title}  ${sent.status}`);
    for (const item of [...sent.result.errors, ...sent.result.warnings]) {
      out(`        ${item.type} ${item.code}: ${item.message}`);
    }
  }
  process.exit(run.passed && categoriesPassed ? 0 : 1);
} catch (error) {
  if (error instanceof ZatcaError) {
    out(`${error.code}: ${error.message}`);
    if (Array.isArray(error.meta.results)) print('Compliance checks', error.meta.results);
  } else {
    out(String(error instanceof Error ? error.stack : error));
  }
  process.exit(1);
}
