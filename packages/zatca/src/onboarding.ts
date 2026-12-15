import { randomUUID } from 'node:crypto';
import { certificateFromToken, readCertificate, type SigningCertificate } from './certificate';
import { buildCsr, generatePrivateKey, type CsrInput, type ZatcaEnvironment } from './csr';
import { riyadhClock, signDocument, submissionOf, type UnitKeys } from './documents';
import type { CsidResponse, DocumentSubmission, FatooraApi, SubmissionResult } from './fatoora';
import { SAMPLE_KINDS, sampleDocument, type SampleKind } from './samples';
import { FIRST_PREVIOUS_HASH, type ZatcaSeller } from './ubl';

export interface SampleResult {
  kind: SampleKind;
  status: SubmissionResult['status'];
  /** Cleared or reported, with or without warnings. */
  passed: boolean;
  warnings: SubmissionResult['warnings'];
  errors: SubmissionResult['errors'];
}

/**
 * The seller the samples name. The sandbox hands every unit the same fixed certificate, issued for
 * ZATCA's own test VAT number, and refuses a document naming any other: so there, and only there,
 * the samples name the certificate's VAT number. Simulation and production issue the taxpayer's
 * own certificate: their samples name the taxpayer.
 */
export function sampleSeller<T extends { vatNumber: string }>(
  environment: ZatcaEnvironment,
  seller: T,
  certificateVat: string | null,
): T {
  if (environment !== 'sandbox' || !certificateVat || certificateVat === seller.vatNumber.trim()) {
    return seller;
  }
  return { ...seller, vatNumber: certificateVat };
}

/**
 * The six samples, each signed and sent with `send`, chained as a real unit's documents are.
 * Their numbers and issue time come from `now`.
 */
export async function runSamples(
  seller: ZatcaSeller,
  keys: UnitKeys,
  send: (kind: SampleKind, submission: DocumentSubmission) => Promise<SubmissionResult>,
  now: Date,
): Promise<SampleResult[]> {
  const clock = riyadhClock(now);
  const results: SampleResult[] = [];
  let previousHash = FIRST_PREVIOUS_HASH;
  for (const [index, kind] of SAMPLE_KINDS.entries()) {
    const doc = sampleDocument(kind, {
      seller,
      number: `TEST-${clock.date.replace(/-/g, '')}-${index + 1}`,
      uuid: randomUUID(),
      counter: index + 1,
      previousHash,
      issueDate: clock.date,
      issueTime: clock.time,
    });
    const stamped = signDocument(doc, keys);
    previousHash = stamped.invoiceHash;
    const result = await send(kind, submissionOf(stamped, doc.uuid));
    results.push({
      kind,
      status: result.status,
      passed: result.status === 'CLEARED' || result.status === 'REPORTED',
      warnings: result.warnings,
      errors: result.errors,
    });
  }
  return results;
}

export interface Onboarded {
  privateKeyPem: string;
  compliance: CsidResponse;
  production: CsidResponse;
  certificate: SigningCertificate;
  checks: SampleResult[];
}

/**
 * The whole onboarding: a key and its CSR, the compliance CSID from the OTP, the six samples
 * under it, then the production CSID. Throws `FatooraError` at the first step ZATCA refuses; a
 * failed sample returns the results and no production CSID.
 */
export async function onboard(
  client: FatooraApi,
  input: { csr: Omit<CsrInput, 'environment'>; otp: string; seller: ZatcaSeller; now: Date },
): Promise<Onboarded | { failed: SampleResult[] }> {
  const privateKeyPem = generatePrivateKey();
  const csr = buildCsr({ ...input.csr, environment: client.environment }, privateKeyPem);
  const compliance = await client.complianceCsid(csr, input.otp);
  const complianceKeys = {
    privateKeyPem,
    certificate: readCertificate(certificateFromToken(compliance.token)),
  };

  const checks = await runSamples(
    input.seller,
    complianceKeys,
    (_, submission) => client.complianceCheck(compliance, submission),
    input.now,
  );
  if (checks.some((check) => !check.passed)) return { failed: checks };

  const production = await client.productionCsid(compliance, compliance.requestId);
  return {
    privateKeyPem,
    compliance,
    production,
    certificate: readCertificate(certificateFromToken(production.token)),
    checks,
  };
}
