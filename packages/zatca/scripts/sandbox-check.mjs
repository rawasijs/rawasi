/**
 * Runs the whole ZATCA path against the developer portal (sandbox), with no project and no
 * database: connect a unit with the portal's fixed OTP (key, CSR, compliance CSID, the six
 * samples, production CSID), then "test the connection" (the six samples cleared and reported).
 *
 *   pnpm --filter @rawasi/zatca build && pnpm --filter @rawasi/zatca sandbox-check
 *
 * Uses ZATCA's own sample taxpayer (399999999900003), never a real one. Exits non-zero on any
 * failure.
 */
import { SecretBox } from '@rawasi/server';
import { SANDBOX_OTP, ZatcaError, ZatcaUnit } from '../dist/index.js';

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
  process.exit(run.passed ? 0 : 1);
} catch (error) {
  if (error instanceof ZatcaError) {
    out(`${error.code}: ${error.message}`);
    if (Array.isArray(error.meta.results)) print('Compliance checks', error.meta.results);
  } else {
    out(String(error instanceof Error ? error.stack : error));
  }
  process.exit(1);
}
