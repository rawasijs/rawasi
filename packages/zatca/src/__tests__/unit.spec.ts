import { SecretBox } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { submissionOf } from '../documents';
import { FatooraError, submissionResult, type DocumentSubmission } from '../fatoora';
import { sampleDocument } from '../samples';
import { FIRST_PREVIOUS_HASH } from '../ubl';
import {
  ZATCA_IMPLEMENTATION_VERSION,
  ZatcaUnit,
  type ZatcaUnitRecord,
  type ZatcaUnitStore,
} from '../unit';
import { SDK_CERT, SELLER } from './fixtures';

const TOKEN = Buffer.from(SDK_CERT).toString('base64');
const DETAILS = {
  organizationUnit: 'Riyadh Branch',
  commonName: 'Main till',
  serial: 'till-01',
  location: 'RRRD2929',
  industry: 'Retail',
};
// 30 days before the SDK certificate lapses.
const NOW = new Date('2024-03-19T20:49:09Z');

const isStandard = (submission: DocumentSubmission) =>
  Buffer.from(submission.invoice, 'base64').toString().includes('name="0100000"');

function fakeFatoora(options: { refuseKind?: string } = {}) {
  const answer = (submission: DocumentSubmission) =>
    submissionResult(
      200,
      isStandard(submission) ? { clearanceStatus: 'CLEARED' } : { reportingStatus: 'REPORTED' },
    );
  const api = {
    environment: 'sandbox' as const,
    complianceCsid: vi.fn((_csr: string, otp: string) =>
      otp === '123345'
        ? Promise.resolve({
            token: TOKEN,
            secret: 'compliance-secret',
            requestId: '7',
            message: null,
          })
        : Promise.reject(new FatooraError(400, 'The provided OTP is invalid', {})),
    ),
    complianceCheck: vi.fn((_credentials: unknown, submission: DocumentSubmission) => {
      const xml = Buffer.from(submission.invoice, 'base64').toString();
      return Promise.resolve(
        options.refuseKind && xml.includes(options.refuseKind)
          ? submissionResult(400, { reportingStatus: 'NOT_REPORTED' })
          : answer(submission),
      );
    }),
    productionCsid: vi.fn(() =>
      Promise.resolve({ token: TOKEN, secret: 'production-secret', requestId: '8', message: null }),
    ),
    renewProductionCsid: vi.fn(),
    clear: vi.fn((_credentials: unknown, submission: DocumentSubmission) =>
      Promise.resolve(answer(submission)),
    ),
    report: vi.fn((_credentials: unknown, submission: DocumentSubmission) =>
      Promise.resolve(answer(submission)),
    ),
  };
  return api;
}

class MemoryStore implements ZatcaUnitStore {
  readonly records = new Map<string, ZatcaUnitRecord>();
  load(id: string) {
    return Promise.resolve(structuredClone(this.records.get(id)) ?? null);
  }
  save(id: string, record: ZatcaUnitRecord) {
    this.records.set(id, structuredClone(JSON.parse(JSON.stringify(record)) as ZatcaUnitRecord));
    return Promise.resolve();
  }
}

const box = () => new SecretBox({ keys: { k1: SecretBox.generateKey() }, currentKeyId: 'k1' });

let store: MemoryStore;
let fatoora: ReturnType<typeof fakeFatoora>;
let secrets: SecretBox;
const unit = (id = 'acct-1') =>
  new ZatcaUnit({
    id,
    store,
    secrets,
    client: () => fatoora,
    now: () => NOW,
  });

beforeEach(() => {
  store = new MemoryStore();
  fatoora = fakeFatoora();
  secrets = box();
});

async function connected() {
  await unit().configure({ unit: DETAILS }, SELLER);
  return unit().connect('123345', SELLER);
}

describe('a unit before it connects', () => {
  it('starts on the sandbox, not connected, with only the sandbox to choose', async () => {
    await expect(unit().state(SELLER)).resolves.toMatchObject({
      environment: 'sandbox',
      connected: false,
      live: false,
      certificateDaysLeft: null,
      sellerGaps: [],
      allowedEnvironments: ['sandbox'],
      unit: { organizationUnit: '', serial: '' },
    });
  });

  it('keeps its details, trimmed, and refuses a later environment before the one before passed', async () => {
    const state = await unit().configure({ unit: { ...DETAILS, serial: '  till-01 ' } }, SELLER);
    expect(state.unit.serial).toBe('till-01');
    await expect(unit().configure({ environment: 'simulation' }, SELLER)).rejects.toMatchObject({
      code: 'ZATCA_TEST_FIRST',
      meta: { before: 'sandbox' },
    });
    await expect(
      unit().configure({ environment: 'staging' as 'sandbox' }, SELLER),
    ).rejects.toMatchObject({ code: 'ZATCA_ENVIRONMENT' });
  });

  it('will not connect with the unit’s or the seller’s details missing', async () => {
    await expect(unit().connect('123345', SELLER)).rejects.toMatchObject({
      code: 'ZATCA_UNIT_INCOMPLETE',
      meta: { missing: ['organizationUnit', 'commonName', 'serial', 'location', 'industry'] },
    });
    await unit().configure({ unit: DETAILS }, SELLER);
    await expect(
      unit().connect('123345', { ...SELLER, crNumber: '', address: null }),
    ).rejects.toMatchObject({
      code: 'ZATCA_SELLER_INCOMPLETE',
      meta: { gaps: ['commercialRegistration', 'address'] },
    });
    expect(fatoora.complianceCsid).not.toHaveBeenCalled();
  });
});

describe('connecting', () => {
  it('takes the compliance CSID with the OTP, passes the six samples, then the production CSID', async () => {
    const state = await connected();
    expect(fatoora.complianceCsid).toHaveBeenCalledWith(expect.any(String), '123345');
    expect(fatoora.complianceCheck).toHaveBeenCalledTimes(6);
    expect(fatoora.productionCsid).toHaveBeenCalledWith(
      { token: TOKEN, secret: 'compliance-secret', requestId: '7', message: null },
      '7',
    );
    expect(state).toMatchObject({
      connected: true,
      connectedAt: NOW.toISOString(),
      certificateNotAfter: '2024-04-18T20:49:09.000Z',
      certificateDaysLeft: 30,
      live: false,
      lastConnect: { passed: true },
    });
    expect(state.lastConnect!.results).toHaveLength(6);
  });

  it('writes the unit into the CSR, with the solution’s serial', async () => {
    await connected();
    const csr = Buffer.from(fatoora.complianceCsid.mock.calls[0]![0], 'base64').toString();
    const der = Buffer.from(csr.replace(/-----[^-]+-----|\n/g, ''), 'base64').toString('latin1');
    expect(der).toContain('1-Rawasi|2-Rawasi|3-till-01');
    expect(der).toContain('TSTZATCA-Code-Signing');
  });

  it('keeps the key and secrets sealed to the unit, never in the clear', async () => {
    await connected();
    const record = store.records.get('acct-1')!;
    const text = JSON.stringify(record);
    expect(text).not.toContain('PRIVATE KEY');
    expect(text).not.toContain('production-secret');
    expect(text).not.toContain('compliance-secret');
    // A sealed value copied to another unit does not open there.
    store.records.set('acct-2', record);
    await expect(unit('acct-2').signer()).rejects.toMatchObject({ code: 'ZATCA_NOT_CONNECTED' });
    await expect(unit('acct-1').signer()).resolves.toMatchObject({
      credentials: { token: TOKEN, secret: 'production-secret' },
    });
  });

  it('keeps the results and stays disconnected when ZATCA refuses a sample', async () => {
    fatoora = fakeFatoora({ refuseKind: '>383<' });
    await unit().configure({ unit: DETAILS }, SELLER);
    const failure = unit().connect('123345', SELLER);
    await expect(failure).rejects.toMatchObject({ code: 'ZATCA_COMPLIANCE_FAILED' });
    const state = await unit().state(SELLER);
    expect(state.connected).toBe(false);
    expect(state.lastConnect).toMatchObject({ passed: false });
    expect(state.lastConnect!.results.filter((row) => !row.passed)).toHaveLength(2);
    expect(fatoora.productionCsid).not.toHaveBeenCalled();
  });

  it('says what ZATCA said when it refuses the OTP', async () => {
    await unit().configure({ unit: DETAILS }, SELLER);
    await expect(unit().connect('000000', SELLER)).rejects.toMatchObject({
      code: 'ZATCA_REFUSED',
      message: 'ZATCA: The provided OTP is invalid',
      meta: { httpStatus: 400 },
    });
    await expect(unit().state(SELLER)).resolves.toMatchObject({
      connected: false,
      lastConnect: { passed: false, error: 'The provided OTP is invalid' },
    });
  });

  it('renews only a connected unit, with a new key', async () => {
    await unit().configure({ unit: DETAILS }, SELLER);
    await expect(unit().renew('123345', SELLER)).rejects.toMatchObject({
      code: 'ZATCA_NOT_CONNECTED',
    });
    await unit().connect('123345', SELLER);
    const before = store.records.get('acct-1')!.privateKey;
    await unit().renew('123345', SELLER);
    expect(store.records.get('acct-1')!.privateKey).not.toBe(before);
  });
});

describe('testing the connection and moving on', () => {
  it('clears and reports the six samples, then opens simulation', async () => {
    await connected();
    const state = await unit().test(SELLER);
    expect(fatoora.clear).toHaveBeenCalledTimes(3);
    expect(fatoora.report).toHaveBeenCalledTimes(3);
    expect(state.runs[0]).toMatchObject({ environment: 'sandbox', passed: true, current: true });
    expect(state.allowedEnvironments).toEqual(['sandbox', 'simulation']);
    expect(store.records.get('acct-1')!.runs!.sandbox!.version).toBe(ZATCA_IMPLEMENTATION_VERSION);
  });

  it('names the sandbox certificate’s VAT number on the samples sent there', async () => {
    await connected();
    await unit().test({ ...SELLER, vatNumber: '311098666100003' });
    const xml = Buffer.from(fatoora.report.mock.calls[0]![1].invoice, 'base64').toString();
    expect(xml).toContain('<cbc:CompanyID>312345678900003</cbc:CompanyID>');
  });

  it('disconnects when the environment changes, and needs the test again after the legal details change', async () => {
    await connected();
    await unit().test(SELLER);
    const moved = await unit().configure({ environment: 'simulation' }, SELLER);
    expect(moved).toMatchObject({ environment: 'simulation', connected: false });
    const renamed = { ...SELLER, name: 'Maximum Speed Tech Supply Co' };
    const state = await unit().state(renamed);
    expect(state.runs[0]).toMatchObject({ passed: true, current: false });
    expect(state.allowedEnvironments).toEqual(['sandbox']);
  });

  it('keeps a failed run, which opens nothing', async () => {
    await connected();
    fatoora.report.mockResolvedValueOnce(
      submissionResult(400, { reportingStatus: 'NOT_REPORTED' }),
    );
    const state = await unit().test(SELLER);
    expect(state.runs[0]).toMatchObject({ passed: false, current: false });
    expect(state.allowedEnvironments).toEqual(['sandbox']);
  });

  it('never sends samples to production, and needs a connection to test', async () => {
    await expect(unit().test(SELLER)).rejects.toMatchObject({ code: 'ZATCA_NOT_CONNECTED' });
    store.records.set('acct-1', { environment: 'production', connected: true });
    await expect(unit().test(SELLER)).rejects.toMatchObject({ code: 'ZATCA_NO_PRODUCTION_TEST' });
  });

  it('says ZATCA’s words when it cannot be reached during a test', async () => {
    await connected();
    fatoora.clear.mockRejectedValueOnce(new FatooraError(0, 'ZATCA could not be reached.', null));
    await expect(unit().test(SELLER)).rejects.toMatchObject({
      code: 'ZATCA_REFUSED',
      meta: { httpStatus: 0 },
    });
  });
});

describe('real documents', () => {
  const doc = () =>
    sampleDocument('SIMPLIFIED_INVOICE', {
      seller: SELLER,
      number: 'INV-1',
      uuid: 'u-1',
      counter: 1,
      previousHash: FIRST_PREVIOUS_HASH,
      issueDate: '2024-03-19',
      issueTime: '23:49:09',
    });

  it('are signed only by a unit connected on production', async () => {
    await connected();
    await expect(unit().sign(doc())).rejects.toMatchObject({ code: 'ZATCA_NOT_LIVE' });
    expect(await unit().isLive()).toBe(false);

    const record = store.records.get('acct-1')!;
    store.records.set('acct-1', { ...record, environment: 'production' });
    expect(await unit().isLive()).toBe(true);
    const stamped = await unit().sign(doc());
    expect(stamped.xml).toContain('<ds:SignatureValue>');

    await expect(
      unit().submit({ type: 'SIMPLIFIED', submission: submissionOf(stamped, 'u-1') }),
    ).resolves.toMatchObject({ status: 'REPORTED' });
    expect(fatoora.report.mock.calls.at(-1)![0]).toEqual({
      token: TOKEN,
      secret: 'production-secret',
    });
  });

  it('cannot be signed when the key no longer opens', async () => {
    await connected();
    store.records.set('acct-1', { ...store.records.get('acct-1')!, environment: 'production' });
    secrets = box();
    await expect(unit().sign(doc())).rejects.toMatchObject({
      code: 'ZATCA_NOT_CONNECTED',
      message: "The unit's key could not be opened: connect again.",
    });
  });
});
