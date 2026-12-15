import { certificateFromToken, readCertificate } from './certificate';
import { ZATCA_ENVIRONMENTS, type ZatcaEnvironment } from './csr';
import { sellerGaps, signDocument, type UnitKeys } from './documents';
import { ZatcaError } from './errors';
import {
  FatooraClient,
  FatooraError,
  type DocumentSubmission,
  type FatooraApi,
  type FatooraCredentials,
} from './fatoora';
import { onboard, runSamples, sampleSeller, type SampleResult } from './onboarding';
import type { Stamped } from './stamp';
import { submitDocument, type ZatcaSubmission } from './submit';
import type { NationalAddress, ZatcaDocument, ZatcaSeller } from './ubl';

/**
 * The signing code's version. A test run counts for the version it ran on, so a change to how
 * documents are built or signed asks for a new run before the next environment opens.
 */
export const ZATCA_IMPLEMENTATION_VERSION = '2026-12-15.1';

export interface ZatcaUnitDetails {
  /** The branch name, or in a VAT group the member's TIN. */
  organizationUnit: string;
  /** This unit's name, unique to the taxpayer. */
  commonName: string;
  /** The device's serial: the CSR carries `1-<solution>|2-<model>|3-<serial>`. */
  serial: string;
  /** Where the unit sits: the branch's address, short form. */
  location: string;
  industry: string;
}

const BLANK_UNIT: ZatcaUnitDetails = {
  organizationUnit: '',
  commonName: '',
  serial: '',
  location: '',
  industry: '',
};

export interface ZatcaTestRun {
  passed: boolean;
  at: string;
  /** The `ZATCA_IMPLEMENTATION_VERSION` it ran on. */
  version: string;
  /** The seller's legal details it ran with. */
  sellerFingerprint: string;
  results: SampleResult[];
}

export interface ZatcaStoredCredentials {
  token: string;
  /** Sealed. */
  secret: string;
  requestId: string;
}

/** What is kept for one unit, as JSON. Its secrets are sealed before they reach the store. */
export interface ZatcaUnitRecord {
  environment?: ZatcaEnvironment;
  unit?: Partial<ZatcaUnitDetails>;
  connected?: boolean;
  connectedAt?: string;
  /** Sealed. */
  privateKey?: string;
  compliance?: ZatcaStoredCredentials;
  production?: ZatcaStoredCredentials;
  certificateNotAfter?: string;
  lastConnect?: { at: string; passed: boolean; results: SampleResult[]; error?: string };
  runs?: Partial<Record<ZatcaEnvironment, ZatcaTestRun>>;
}

/** The project's `zatca_units` table: one row per unit, one unit per taxpayer. */
export interface ZatcaUnitStore {
  load(unitId: string): Promise<ZatcaUnitRecord | null>;
  save(unitId: string, record: ZatcaUnitRecord): Promise<void>;
}

/** Seals the unit's key and secrets at rest: `SecretBox` from `@rawasi/server`. */
export interface ZatcaSecrets {
  seal(plaintext: string, context?: string): string;
  open(sealed: string, context?: string): string;
}

/** The seller as every document names it; `address` is null while the national address is incomplete. */
export interface ZatcaSellerDetails {
  name: string;
  vatNumber: string;
  crNumber: string;
  address: NationalAddress | null;
}

export interface ZatcaUnitState {
  environment: ZatcaEnvironment;
  unit: ZatcaUnitDetails;
  connected: boolean;
  connectedAt: string | null;
  certificateNotAfter: string | null;
  /** Days before the certificate lapses: warn from 30, then renew with a new OTP. */
  certificateDaysLeft: number | null;
  /** Connected on production: real documents are signed and sent. */
  live: boolean;
  /** What the seller's legal details miss before anything can be signed. */
  sellerGaps: string[];
  /** Each environment's last test run, and whether it still counts. */
  runs: {
    environment: ZatcaEnvironment;
    passed: boolean;
    current: boolean;
    at: string | null;
    results: SampleResult[];
  }[];
  /** The environments that may be chosen now. */
  allowedEnvironments: ZatcaEnvironment[];
  lastConnect: ZatcaUnitRecord['lastConnect'] | null;
}

export interface ZatcaUnitOptions {
  /** The unit's key in the store: `'default'`, or the taxpayer's account id in a multi-tenant project. */
  id: string;
  store: ZatcaUnitStore;
  secrets: ZatcaSecrets;
  /** The Fatoora client for an environment; tests pass a fake. */
  client?: (environment: ZatcaEnvironment) => FatooraApi;
  /** The solution's and the model's names in the CSR's serial number. */
  solution?: string;
  model?: string;
  now?: () => Date;
}

/** What signs and sends a connected unit's documents. */
export interface ZatcaSigner {
  environment: ZatcaEnvironment;
  keys: UnitKeys;
  credentials: FatooraCredentials;
  client: FatooraApi;
}

const DAY_MS = 86_400_000;

function fingerprintOf(seller: ZatcaSellerDetails): string {
  return JSON.stringify([seller.name, seller.vatNumber, seller.crNumber, seller.address]);
}

/**
 * One solution unit (EGS) and everything it does with ZATCA, whatever the framework:
 *
 * - `configure` the environment and the unit's details (a change disconnects: the certificate was
 *   issued for that unit, there);
 * - `connect` with the OTP from the taxpayer's Fatoora portal: a key made here, the compliance
 *   CSID, the six sample documents, the production CSID; `renew` does it again before the
 *   certificate lapses;
 * - `test` the connection: the six samples cleared and reported, never on production. A pass on
 *   the sandbox opens simulation, a pass on simulation opens production, each on this code and
 *   these legal details;
 * - `sign` and `submit` real documents, only while connected on production.
 *
 * The key and secrets are sealed with `secrets` and never returned.
 */
export class ZatcaUnit {
  constructor(private readonly options: ZatcaUnitOptions) {}

  private now(): Date {
    return this.options.now ? this.options.now() : new Date();
  }

  private client(environment: ZatcaEnvironment): FatooraApi {
    return this.options.client?.(environment) ?? new FatooraClient(environment);
  }

  /** Binds a sealed value to this unit, so one copied to another unit does not open. */
  private context(name: string): string {
    return `zatca:${this.options.id}:${name}`;
  }

  private async record(): Promise<ZatcaUnitRecord> {
    return (await this.options.store.load(this.options.id)) ?? {};
  }

  private save(record: ZatcaUnitRecord): Promise<void> {
    return this.options.store.save(this.options.id, record);
  }

  private runCounts(
    record: ZatcaUnitRecord,
    environment: ZatcaEnvironment,
    fingerprint: string,
  ): boolean {
    const run = record.runs?.[environment];
    return Boolean(
      run?.passed &&
      run.version === ZATCA_IMPLEMENTATION_VERSION &&
      run.sellerFingerprint === fingerprint,
    );
  }

  private allowed(record: ZatcaUnitRecord, fingerprint: string): ZatcaEnvironment[] {
    return ZATCA_ENVIRONMENTS.filter(
      (_, index) =>
        index === 0 || this.runCounts(record, ZATCA_ENVIRONMENTS[index - 1]!, fingerprint),
    );
  }

  private completeSeller(seller: ZatcaSellerDetails): ZatcaSeller {
    const gaps = sellerGaps(seller);
    if (gaps.length > 0 || !seller.address) {
      throw new ZatcaError(
        'ZATCA_SELLER_INCOMPLETE',
        `The seller's legal details are incomplete: ${gaps.join(', ')}.`,
        { gaps },
      );
    }
    return { ...seller, address: seller.address };
  }

  async state(seller: ZatcaSellerDetails): Promise<ZatcaUnitState> {
    const record = await this.record();
    const fingerprint = fingerprintOf(seller);
    const environment = record.environment ?? 'sandbox';
    const notAfter = record.certificateNotAfter ? new Date(record.certificateNotAfter) : null;
    return {
      environment,
      unit: { ...BLANK_UNIT, ...record.unit },
      connected: record.connected === true,
      connectedAt: record.connectedAt ?? null,
      certificateNotAfter: notAfter?.toISOString() ?? null,
      certificateDaysLeft: notAfter
        ? Math.floor((notAfter.getTime() - this.now().getTime()) / DAY_MS)
        : null,
      live: record.connected === true && environment === 'production',
      sellerGaps: sellerGaps(seller),
      runs: ZATCA_ENVIRONMENTS.map((env) => {
        const run = record.runs?.[env];
        return {
          environment: env,
          passed: run?.passed ?? false,
          current: this.runCounts(record, env, fingerprint),
          at: run?.at ?? null,
          results: run?.results ?? [],
        };
      }),
      allowedEnvironments: this.allowed(record, fingerprint),
      lastConnect: record.lastConnect ?? null,
    };
  }

  /** The environment and the unit's details. Changing either disconnects. */
  async configure(
    input: { environment?: ZatcaEnvironment; unit?: Partial<ZatcaUnitDetails> },
    seller: ZatcaSellerDetails,
  ): Promise<ZatcaUnitState> {
    const record = await this.record();
    const current = record.environment ?? 'sandbox';
    const environment = input.environment ?? current;
    if (!ZATCA_ENVIRONMENTS.includes(environment)) {
      throw new ZatcaError('ZATCA_ENVIRONMENT', `Unknown environment: ${String(environment)}.`);
    }
    if (
      environment !== current &&
      !this.allowed(record, fingerprintOf(seller)).includes(environment)
    ) {
      const before = ZATCA_ENVIRONMENTS[ZATCA_ENVIRONMENTS.indexOf(environment) - 1]!;
      throw new ZatcaError(
        'ZATCA_TEST_FIRST',
        `Connect on ${before} and pass "test the connection" there first.`,
        { before },
      );
    }
    const kept = { ...BLANK_UNIT, ...record.unit };
    const unit = { ...kept, ...clean(input.unit ?? {}) };
    const changed = environment !== current || JSON.stringify(unit) !== JSON.stringify(kept);
    await this.save({
      ...record,
      environment,
      unit,
      ...(changed
        ? {
            connected: false,
            connectedAt: undefined,
            privateKey: undefined,
            compliance: undefined,
            production: undefined,
            certificateNotAfter: undefined,
          }
        : {}),
    });
    return this.state(seller);
  }

  /**
   * Connects with the OTP from the taxpayer's Fatoora portal (the developer portal takes
   * `SANDBOX_OTP`): a key made here, the compliance CSID, the six samples, the production CSID.
   */
  connect(otp: string, seller: ZatcaSellerDetails): Promise<ZatcaUnitState> {
    return this.onboard(otp, seller, false);
  }

  /** Before the certificate lapses: connecting again with a new OTP, a new key and certificate. */
  renew(otp: string, seller: ZatcaSellerDetails): Promise<ZatcaUnitState> {
    return this.onboard(otp, seller, true);
  }

  private async onboard(
    otp: string,
    seller: ZatcaSellerDetails,
    renew: boolean,
  ): Promise<ZatcaUnitState> {
    const record = await this.record();
    const full = this.completeSeller(seller);
    const unit = { ...BLANK_UNIT, ...record.unit };
    const missing = (Object.keys(BLANK_UNIT) as (keyof ZatcaUnitDetails)[]).filter(
      (key) => !unit[key].trim(),
    );
    if (missing.length > 0) {
      throw new ZatcaError(
        'ZATCA_UNIT_INCOMPLETE',
        `The unit's details are incomplete: ${missing.join(', ')}.`,
        { missing },
      );
    }
    if (renew && !record.connected) {
      throw new ZatcaError(
        'ZATCA_NOT_CONNECTED',
        'Connect first: renewing is for a connected unit.',
      );
    }

    const environment = record.environment ?? 'sandbox';
    const now = this.now();
    const at = now.toISOString();
    try {
      const result = await onboard(this.client(environment), {
        otp: otp.trim(),
        seller: full,
        now,
        csr: {
          vatNumber: full.vatNumber,
          organizationName: full.name,
          organizationUnit: unit.organizationUnit,
          commonName: unit.commonName,
          serialNumber: `1-${this.options.solution ?? 'Rawasi'}|2-${this.options.model ?? 'Rawasi'}|3-${unit.serial}`,
          invoiceType: '1100',
          location: unit.location,
          industry: unit.industry,
        },
      });
      if ('failed' in result) {
        await this.save({ ...record, lastConnect: { at, passed: false, results: result.failed } });
        throw new ZatcaError(
          'ZATCA_COMPLIANCE_FAILED',
          'ZATCA refused a sample document: see the results.',
          { results: result.failed },
        );
      }
      await this.save({
        ...record,
        connected: true,
        connectedAt: at,
        privateKey: this.options.secrets.seal(result.privateKeyPem, this.context('privateKey')),
        compliance: {
          token: result.compliance.token,
          secret: this.options.secrets.seal(result.compliance.secret, this.context('compliance')),
          requestId: result.compliance.requestId,
        },
        production: {
          token: result.production.token,
          secret: this.options.secrets.seal(result.production.secret, this.context('production')),
          requestId: result.production.requestId,
        },
        certificateNotAfter: result.certificate.notAfter.toISOString(),
        lastConnect: { at, passed: true, results: result.checks },
      });
    } catch (error) {
      if (error instanceof FatooraError) {
        await this.save({
          ...record,
          lastConnect: { at, passed: false, results: [], error: error.message },
        });
        throw refused(error);
      }
      throw error;
    }
    return this.state(seller);
  }

  /**
   * "Test the connection": the six samples, signed with the production CSID and cleared or
   * reported in this environment. Never on production: they would be real invoices.
   */
  async test(seller: ZatcaSellerDetails): Promise<ZatcaUnitState> {
    const record = await this.record();
    const environment = record.environment ?? 'sandbox';
    if (environment === 'production') {
      throw new ZatcaError(
        'ZATCA_NO_PRODUCTION_TEST',
        'Sample documents are never sent to production: they would be real invoices.',
      );
    }
    const full = this.completeSeller(seller);
    const { keys, credentials, client } = this.open(record);
    const now = this.now();
    let results: SampleResult[];
    try {
      results = await runSamples(
        sampleSeller(environment, full, keys.certificate.vatNumber),
        keys,
        (kind, submission) =>
          kind.startsWith('STANDARD')
            ? client.clear(credentials, submission)
            : client.report(credentials, submission),
        now,
      );
    } catch (error) {
      if (error instanceof FatooraError) throw refused(error);
      throw error;
    }
    const run: ZatcaTestRun = {
      passed: results.every((row) => row.passed),
      at: now.toISOString(),
      version: ZATCA_IMPLEMENTATION_VERSION,
      sellerFingerprint: fingerprintOf(seller),
      results,
    };
    await this.save({ ...record, runs: { ...record.runs, [environment]: run } });
    return this.state(seller);
  }

  /** Connected on production: real documents are signed and sent. */
  async isLive(): Promise<boolean> {
    const record = await this.record();
    return record.connected === true && record.environment === 'production';
  }

  /** The connected unit's key, certificate and credentials, opened. */
  async signer(): Promise<ZatcaSigner> {
    return this.open(await this.record());
  }

  /**
   * Signs a real document. Do it in the transaction that issues it, with `nextInChain` read there.
   * Only a unit connected on production signs: a test certificate on a customer's invoice would
   * be a document ZATCA never sees.
   */
  async sign(doc: ZatcaDocument): Promise<Stamped> {
    const record = await this.record();
    if (record.environment !== 'production') {
      throw new ZatcaError(
        'ZATCA_NOT_LIVE',
        'Real documents are signed only by a unit connected on production.',
      );
    }
    return signDocument(doc, this.open(record).keys);
  }

  /** Sends a signed document: see `submitDocument`. Run it from a job, after the commit. */
  async submit(document: {
    type: ZatcaDocument['type'];
    submission: DocumentSubmission;
  }): Promise<ZatcaSubmission> {
    const { client, credentials } = await this.signer();
    return submitDocument(client, credentials, document);
  }

  private open(record: ZatcaUnitRecord): ZatcaSigner {
    if (!record.connected || !record.privateKey || !record.production) {
      throw new ZatcaError('ZATCA_NOT_CONNECTED', 'The unit is not connected to ZATCA.');
    }
    let privateKeyPem: string;
    let secret: string;
    try {
      privateKeyPem = this.options.secrets.open(record.privateKey, this.context('privateKey'));
      secret = this.options.secrets.open(record.production.secret, this.context('production'));
    } catch {
      throw new ZatcaError(
        'ZATCA_NOT_CONNECTED',
        "The unit's key could not be opened: connect again.",
      );
    }
    const environment = record.environment ?? 'sandbox';
    return {
      environment,
      keys: {
        privateKeyPem,
        certificate: readCertificate(certificateFromToken(record.production.token)),
      },
      credentials: { token: record.production.token, secret },
      client: this.client(environment),
    };
  }
}

function refused(error: FatooraError): ZatcaError {
  return new ZatcaError('ZATCA_REFUSED', `ZATCA: ${error.message}`, {
    httpStatus: error.httpStatus,
  });
}

function clean(unit: Partial<ZatcaUnitDetails>): Partial<ZatcaUnitDetails> {
  return Object.fromEntries(
    Object.entries(unit)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([key, value]) => [key, value.trim()]),
  );
}
