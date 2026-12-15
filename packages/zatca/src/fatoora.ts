import type { ZatcaEnvironment } from './csr';

/**
 * ZATCA's Fatoora API. The base URL is chosen from this fixed list, never typed in: a project picks
 * an environment, not an address.
 */
export const FATOORA_URLS: Record<ZatcaEnvironment, string> = {
  sandbox: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal',
  simulation: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation',
  production: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/core',
};

/** The developer portal takes this OTP for every request; the other environments want the taxpayer's own. */
export const SANDBOX_OTP = '123345';

export interface FatooraCredentials {
  /** `binarySecurityToken`: Base64 of the certificate's Base64. */
  token: string;
  secret: string;
}

export interface CsidResponse extends FatooraCredentials {
  requestId: string;
  message: string | null;
}

export interface ValidationMessage {
  type: string;
  code: string;
  category: string;
  message: string;
  status: string;
}

export type SubmissionStatus =
  'CLEARED' | 'REPORTED' | 'REJECTED' | 'NOT_CLEARED' | 'NOT_REPORTED' | 'ERROR';

export interface SubmissionResult {
  /** 200 accepted, 202 accepted with warnings, 400 rejected, 303 clearance switched off. */
  httpStatus: number;
  status: SubmissionStatus;
  warnings: ValidationMessage[];
  errors: ValidationMessage[];
  /** A standard document as ZATCA cleared and stamped it: Base64 XML. */
  clearedInvoice: string | null;
  /** The whole answer, to keep with the document. */
  raw: unknown;
}

export interface DocumentSubmission {
  invoiceHash: string;
  uuid: string;
  /** Base64 of the signed XML. */
  invoice: string;
}

/**
 * ZATCA refused a request, or did not answer (`httpStatus` 0). The message is ZATCA's own words;
 * it never holds the OTP or a secret.
 */
export class FatooraError extends Error {
  constructor(
    readonly httpStatus: number,
    message: string,
    readonly body: unknown,
  ) {
    super(message);
    this.name = 'FatooraError';
  }
}

export interface FatooraClientOptions {
  fetch?: typeof fetch;
  /** Default 30 seconds. */
  timeoutMs?: number;
}

export class FatooraClient {
  constructor(
    readonly environment: ZatcaEnvironment,
    private readonly options: FatooraClientOptions = {},
  ) {}

  private async call(
    method: 'POST' | 'PATCH',
    path: string,
    body: unknown,
    headers: Record<string, string>,
    credentials?: FatooraCredentials,
  ): Promise<{ status: number; json: unknown }> {
    let response: Response;
    try {
      response = await (this.options.fetch ?? fetch)(`${FATOORA_URLS[this.environment]}${path}`, {
        method,
        // A 303 means clearance is switched off: read it, never follow it.
        redirect: 'manual',
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 30_000),
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'en',
          'Accept-Version': 'V2',
          'Content-Type': 'application/json',
          ...(credentials
            ? {
                Authorization: `Basic ${Buffer.from(`${credentials.token}:${credentials.secret}`).toString('base64')}`,
              }
            : {}),
          ...headers,
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      throw new FatooraError(
        0,
        name === 'TimeoutError' || name === 'AbortError'
          ? 'ZATCA did not answer in time.'
          : 'ZATCA could not be reached.',
        null,
      );
    }
    const text = await response.text();
    let json: unknown;
    try {
      json = text ? (JSON.parse(text) as unknown) : null;
    } catch {
      json = { raw: text };
    }
    return { status: response.status, json };
  }

  private csid(status: number, json: unknown): CsidResponse {
    const body = recordOf(json);
    if (
      status !== 200 ||
      typeof body.binarySecurityToken !== 'string' ||
      typeof body.secret !== 'string'
    ) {
      throw new FatooraError(status, messageOf(body) ?? `ZATCA answered ${status}.`, json);
    }
    return {
      token: body.binarySecurityToken,
      secret: body.secret,
      requestId:
        typeof body.requestID === 'number' || typeof body.requestID === 'string'
          ? String(body.requestID)
          : '',
      message: typeof body.dispositionMessage === 'string' ? body.dispositionMessage : null,
    };
  }

  /** Step 1: the CSR and the taxpayer's one-time password → a compliance CSID. */
  async complianceCsid(csr: string, otp: string): Promise<CsidResponse> {
    const { status, json } = await this.call('POST', '/compliance', { csr }, { OTP: otp });
    return this.csid(status, json);
  }

  /** Step 2: each kind of document the unit issues, checked under the compliance CSID. */
  async complianceCheck(
    credentials: FatooraCredentials,
    document: DocumentSubmission,
  ): Promise<SubmissionResult> {
    const { status, json } = await this.call(
      'POST',
      '/compliance/invoices',
      document,
      {},
      credentials,
    );
    return submissionResult(status, json);
  }

  /** Step 3: the compliance request → the production CSID that signs real documents. */
  async productionCsid(
    credentials: FatooraCredentials,
    complianceRequestId: string,
  ): Promise<CsidResponse> {
    const { status, json } = await this.call(
      'POST',
      '/production/csids',
      { compliance_request_id: complianceRequestId },
      {},
      credentials,
    );
    return this.csid(status, json);
  }

  /** Before the certificate lapses: a new CSR and a new OTP, under the current production CSID. */
  async renewProductionCsid(
    credentials: FatooraCredentials,
    csr: string,
    otp: string,
  ): Promise<CsidResponse> {
    const { status, json } = await this.call(
      'PATCH',
      '/production/csids',
      { csr },
      { OTP: otp },
      credentials,
    );
    return this.csid(status, json);
  }

  /** A simplified document, within 24 hours of issue. */
  async report(
    credentials: FatooraCredentials,
    document: DocumentSubmission,
  ): Promise<SubmissionResult> {
    const { status, json } = await this.call(
      'POST',
      '/invoices/reporting/single',
      document,
      { 'Clearance-Status': '0' },
      credentials,
    );
    return submissionResult(status, json);
  }

  /** A standard document, before the buyer gets it. */
  async clear(
    credentials: FatooraCredentials,
    document: DocumentSubmission,
  ): Promise<SubmissionResult> {
    const { status, json } = await this.call(
      'POST',
      '/invoices/clearance/single',
      document,
      { 'Clearance-Status': '1' },
      credentials,
    );
    return submissionResult(status, json);
  }
}

/** What the rest of the package needs of a Fatoora client: a fake for tests fits it. */
export type FatooraApi = Pick<
  FatooraClient,
  | 'environment'
  | 'complianceCsid'
  | 'complianceCheck'
  | 'productionCsid'
  | 'renewProductionCsid'
  | 'report'
  | 'clear'
>;

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function messageOf(body: Record<string, unknown>): string | null {
  const errors = Array.isArray(body.errors) ? (body.errors as unknown[]) : [];
  const first = recordOf(errors[0]);
  if (typeof first.message === 'string') return first.message;
  if (typeof body.message === 'string') return body.message;
  if (typeof body.errorMessage === 'string') return body.errorMessage;
  return null;
}

const asText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';

function messages(list: unknown): ValidationMessage[] {
  return Array.isArray(list)
    ? (list as unknown[]).map((entry) => {
        const item = recordOf(entry);
        return {
          type: asText(item.type),
          code: asText(item.code),
          category: asText(item.category),
          message: asText(item.message),
          status: asText(item.status),
        };
      })
    : [];
}

/** What a clearance, a report or a compliance check answered. */
export function submissionResult(httpStatus: number, json: unknown): SubmissionResult {
  const body = recordOf(json);
  const validation = recordOf(body.validationResults);
  const errors = messages(validation.errorMessages);
  const warnings = messages(validation.warningMessages);
  const clearance = typeof body.clearanceStatus === 'string' ? body.clearanceStatus : null;
  const reporting = typeof body.reportingStatus === 'string' ? body.reportingStatus : null;

  let status: SubmissionStatus = 'ERROR';
  if (clearance === 'CLEARED') status = 'CLEARED';
  else if (reporting === 'REPORTED') status = 'REPORTED';
  else if (clearance === 'NOT_CLEARED') status = 'NOT_CLEARED';
  else if (reporting === 'NOT_REPORTED') status = 'NOT_REPORTED';
  else if (httpStatus === 400) status = 'REJECTED';

  if (errors.length === 0 && httpStatus >= 400 && httpStatus !== 400) {
    errors.push({
      type: 'ERROR',
      code: `HTTP_${httpStatus}`,
      category: 'HTTP',
      message: messageOf(body) ?? `ZATCA answered ${httpStatus}.`,
      status: 'ERROR',
    });
  }
  return {
    httpStatus,
    status,
    warnings,
    errors,
    clearedInvoice: typeof body.clearedInvoice === 'string' ? body.clearedInvoice : null,
    raw: json,
  };
}
