import { qrFromXml } from './documents';
import {
  FatooraError,
  type DocumentSubmission,
  type FatooraApi,
  type FatooraCredentials,
  type SubmissionResult,
} from './fatoora';
import type { ZatcaDocumentType } from './ubl';

/**
 * Retries for the job that sends a document: twelve tries, doubling from a minute, cover the
 * 24 hours a simplified document has to be reported in. As `defineJob` (`@rawasi/nest-jobs`) takes
 * them.
 */
export const ZATCA_SUBMIT_RETRY = { attempts: 12, backoffMs: 60_000 } as const;

export type ZatcaSubmission =
  | {
      status: 'CLEARED' | 'REPORTED';
      /** On a cleared document: ZATCA's own XML, the one the buyer gets. Keep it in place of yours. */
      clearedXml: string | null;
      /** On a cleared document: the QR in ZATCA's XML. */
      qr: string | null;
      result: SubmissionResult;
    }
  | {
      /**
       * ZATCA refused it, finally. An issued document is never edited: keep its errors, fix the
       * data, and issue the correction.
       */
      status: 'REJECTED';
      result: SubmissionResult;
    };

/**
 * Sends one signed document: cleared when standard, reported when simplified; reported instead
 * when ZATCA has clearance switched off (303). A refusal comes back as `REJECTED`; anything else
 * (no answer, a 5xx, a refused certificate) throws `FatooraError`, so a queue tries again.
 */
export async function submitDocument(
  client: FatooraApi,
  credentials: FatooraCredentials,
  document: { type: ZatcaDocumentType; submission: DocumentSubmission },
): Promise<ZatcaSubmission> {
  let result =
    document.type === 'STANDARD'
      ? await client.clear(credentials, document.submission)
      : await client.report(credentials, document.submission);
  if (result.httpStatus === 303) result = await client.report(credentials, document.submission);

  if (result.status === 'CLEARED' || result.status === 'REPORTED') {
    const clearedXml = result.clearedInvoice
      ? Buffer.from(result.clearedInvoice, 'base64').toString('utf8')
      : null;
    return {
      status: result.status,
      clearedXml,
      qr: clearedXml ? qrFromXml(clearedXml) : null,
      result,
    };
  }
  if (
    result.httpStatus === 400 ||
    result.status === 'NOT_CLEARED' ||
    result.status === 'NOT_REPORTED' ||
    result.status === 'REJECTED'
  ) {
    return { status: 'REJECTED', result };
  }
  throw new FatooraError(
    result.httpStatus,
    result.errors[0]?.message ?? `ZATCA answered ${result.httpStatus}.`,
    result.raw,
  );
}
