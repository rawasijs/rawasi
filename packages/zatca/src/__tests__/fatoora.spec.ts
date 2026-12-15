import { describe, expect, it, vi } from 'vitest';
import { signDocument, submissionOf } from '../documents';
import {
  FATOORA_URLS,
  FatooraClient,
  FatooraError,
  submissionResult,
  type DocumentSubmission,
  type FatooraApi,
  type SubmissionResult,
} from '../fatoora';
import { runSamples } from '../onboarding';
import { SAMPLE_KINDS, sampleDocument } from '../samples';
import { ZATCA_SUBMIT_RETRY, submitDocument } from '../submit';
import { FIRST_PREVIOUS_HASH } from '../ubl';
import { readCertificate } from '../certificate';
import { SDK_CERT, SDK_KEY, SELLER } from './fixtures';

const credentials = { token: 'dG9rZW4=', secret: 'secret' };
const submission: DocumentSubmission = { invoiceHash: 'h=', uuid: 'u-1', invoice: 'PEludm9pY2U+' };

function client(
  environment: 'sandbox' | 'simulation' | 'production',
  status: number,
  body: unknown,
) {
  const fetchImpl = vi.fn(() =>
    Promise.resolve(
      new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
    ),
  );
  const call = (index = 0) =>
    fetchImpl.mock.calls[index] as unknown as [
      string,
      RequestInit & { headers: Record<string, string> },
    ];
  return { fatoora: new FatooraClient(environment, { fetch: fetchImpl }), fetchImpl, call };
}

describe('the Fatoora client', () => {
  it('asks for a compliance CSID with the CSR and the OTP, on the environment’s own address', async () => {
    const { fatoora, call } = client('sandbox', 200, {
      binarySecurityToken: 'VE9LRU4=',
      secret: 's3cret',
      requestID: 1234567890123,
      dispositionMessage: 'ISSUED',
    });
    await expect(fatoora.complianceCsid('Q1NS', '123345')).resolves.toEqual({
      token: 'VE9LRU4=',
      secret: 's3cret',
      requestId: '1234567890123',
      message: 'ISSUED',
    });
    const [url, init] = call();
    expect(url).toBe(`${FATOORA_URLS.sandbox}/compliance`);
    expect(init.method).toBe('POST');
    expect(init.redirect).toBe('manual');
    expect(init.headers.OTP).toBe('123345');
    expect(init.headers['Accept-Version']).toBe('V2');
    expect(init.headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body as string)).toEqual({ csr: 'Q1NS' });
  });

  it('signs in with the CSID as Basic credentials, and names the document’s clearance', async () => {
    const cleared = client('production', 200, { clearanceStatus: 'CLEARED' });
    await cleared.fatoora.clear(credentials, submission);
    const [url, init] = cleared.call();
    expect(url).toBe(`${FATOORA_URLS.production}/invoices/clearance/single`);
    expect(init.headers.Authorization).toBe(
      `Basic ${Buffer.from('dG9rZW4=:secret').toString('base64')}`,
    );
    expect(init.headers['Clearance-Status']).toBe('1');

    const reported = client('simulation', 200, { reportingStatus: 'REPORTED' });
    await reported.fatoora.report(credentials, submission);
    expect(reported.call()[0]).toBe(`${FATOORA_URLS.simulation}/invoices/reporting/single`);
    expect(reported.call()[1].headers['Clearance-Status']).toBe('0');
  });

  it('takes the production CSID for the compliance request, and renews it with a new CSR and OTP', async () => {
    const answer = { binarySecurityToken: 'VE9LRU4=', secret: 's', requestID: '42' };
    const issued = client('sandbox', 200, answer);
    await issued.fatoora.productionCsid(credentials, '42');
    expect(issued.call()[0]).toBe(`${FATOORA_URLS.sandbox}/production/csids`);
    expect(JSON.parse(issued.call()[1].body as string)).toEqual({ compliance_request_id: '42' });

    const renewed = client('production', 200, answer);
    await renewed.fatoora.renewProductionCsid(credentials, 'Q1NS', '654321');
    expect(renewed.call()[1].method).toBe('PATCH');
    expect(renewed.call()[1].headers.OTP).toBe('654321');
  });

  it('fails with ZATCA’s own words when it refuses a CSID', async () => {
    const { fatoora } = client('sandbox', 400, {
      errors: [{ code: 'Invalid-OTP', message: 'The provided OTP is invalid' }],
    });
    const failure = fatoora.complianceCsid('Q1NS', '000000');
    await expect(failure).rejects.toBeInstanceOf(FatooraError);
    await expect(failure).rejects.toMatchObject({
      httpStatus: 400,
      message: 'The provided OTP is invalid',
    });
    const text = client('sandbox', 500, 'Service Unavailable');
    await expect(text.fatoora.complianceCsid('Q1NS', '1')).rejects.toMatchObject({
      httpStatus: 500,
      body: { raw: 'Service Unavailable' },
    });
  });

  it('turns no answer into a FatooraError with status 0', async () => {
    const unreachable = new FatooraClient('sandbox', {
      fetch: vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    });
    await expect(unreachable.report(credentials, submission)).rejects.toMatchObject({
      httpStatus: 0,
      message: 'ZATCA could not be reached.',
    });
    const slow = new FatooraClient('sandbox', {
      fetch: vi.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) =>
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error)),
          ),
      ),
      timeoutMs: 20,
    });
    await expect(slow.report(credentials, submission)).rejects.toMatchObject({
      message: 'ZATCA did not answer in time.',
    });
  });
});

describe('ZATCA’s answers', () => {
  it('reads a clearance, a report with warnings, and a refusal', () => {
    expect(
      submissionResult(200, { clearanceStatus: 'CLEARED', clearedInvoice: 'PD94' }).status,
    ).toBe('CLEARED');
    const warned = submissionResult(202, {
      reportingStatus: 'REPORTED',
      validationResults: {
        warningMessages: [{ type: 'WARNING', code: 'BR-KSA-50', message: 'x' }],
      },
    });
    expect(warned.status).toBe('REPORTED');
    expect(warned.warnings[0]!.code).toBe('BR-KSA-50');
    const refused = submissionResult(400, {
      reportingStatus: 'NOT_REPORTED',
      validationResults: {
        errorMessages: [{ type: 'ERROR', code: 'invalid-invoice-hash', message: 'y' }],
      },
    });
    expect(refused.status).toBe('NOT_REPORTED');
    expect(refused.errors[0]!.code).toBe('invalid-invoice-hash');
    expect(submissionResult(400, {}).status).toBe('REJECTED');
    expect(submissionResult(500, {}).errors[0]!.code).toBe('HTTP_500');
    expect(submissionResult(500, null).status).toBe('ERROR');
  });
});

const result = (status: SubmissionResult['status'], httpStatus = 200): SubmissionResult => ({
  httpStatus,
  status,
  warnings: [],
  errors: [],
  clearedInvoice: null,
  raw: {},
});

function fake(answers: Partial<Record<'clear' | 'report', SubmissionResult[]>>) {
  const queue = { clear: [...(answers.clear ?? [])], report: [...(answers.report ?? [])] };
  const api = {
    environment: 'production' as const,
    clear: vi.fn(() => Promise.resolve(queue.clear.shift() ?? result('CLEARED'))),
    report: vi.fn(() => Promise.resolve(queue.report.shift() ?? result('REPORTED'))),
    complianceCsid: vi.fn(),
    complianceCheck: vi.fn(),
    productionCsid: vi.fn(),
    renewProductionCsid: vi.fn(),
  };
  return { api: api as unknown as FatooraApi & typeof api };
}

describe('sending a signed document', () => {
  const signed = () => {
    const doc = sampleDocument('STANDARD_INVOICE', {
      seller: SELLER,
      number: 'INV-1',
      uuid: 'u-1',
      counter: 1,
      previousHash: FIRST_PREVIOUS_HASH,
      issueDate: '2026-12-15',
      issueTime: '09:00:00',
    });
    return signDocument(doc, { privateKeyPem: SDK_KEY, certificate: readCertificate(SDK_CERT) });
  };

  it('clears a standard document and keeps ZATCA’s own XML and QR', async () => {
    const stamped = signed();
    const { api } = fake({
      clear: [
        {
          ...result('CLEARED'),
          clearedInvoice: Buffer.from(stamped.xml.replace('INV-1', 'INV-1-CLEARED')).toString(
            'base64',
          ),
        },
      ],
    });
    const sent = await submitDocument(api, credentials, {
      type: 'STANDARD',
      submission: submissionOf(stamped, 'u-1'),
    });
    expect(api.clear).toHaveBeenCalledOnce();
    expect(sent).toMatchObject({ status: 'CLEARED', qr: stamped.qr });
    expect(sent.status === 'CLEARED' && sent.clearedXml).toContain('INV-1-CLEARED');
  });

  it('reports a simplified one, and reports a standard one when clearance is switched off', async () => {
    const simplified = fake({});
    await expect(
      submitDocument(simplified.api, credentials, { type: 'SIMPLIFIED', submission }),
    ).resolves.toMatchObject({ status: 'REPORTED', clearedXml: null, qr: null });
    expect(simplified.api.clear).not.toHaveBeenCalled();

    const off = fake({});
    off.api.clear.mockResolvedValueOnce(result('ERROR', 303));
    await expect(
      submitDocument(off.api, credentials, { type: 'STANDARD', submission }),
    ).resolves.toMatchObject({ status: 'REPORTED' });
    expect(off.api.report).toHaveBeenCalledOnce();
  });

  it('keeps a refusal as final, and throws on anything else so a queue tries again', async () => {
    const refused = fake({ report: [] });
    refused.api.report.mockResolvedValueOnce(result('NOT_REPORTED', 400));
    await expect(
      submitDocument(refused.api, credentials, { type: 'SIMPLIFIED', submission }),
    ).resolves.toMatchObject({ status: 'REJECTED' });

    const down = fake({});
    down.api.report.mockResolvedValueOnce(result('ERROR', 503));
    await expect(
      submitDocument(down.api, credentials, { type: 'SIMPLIFIED', submission }),
    ).rejects.toBeInstanceOf(FatooraError);
    expect(ZATCA_SUBMIT_RETRY).toEqual({ attempts: 12, backoffMs: 60_000 });
  });
});

describe('the six samples', () => {
  it('are signed and sent in order, each chained on the one before', async () => {
    const sent: { kind: string; submission: DocumentSubmission }[] = [];
    const results = await runSamples(
      SELLER,
      { privateKeyPem: SDK_KEY, certificate: readCertificate(SDK_CERT) },
      (kind, sub) => {
        sent.push({ kind, submission: sub });
        return Promise.resolve(
          submissionResult(kind === 'SIMPLIFIED_DEBIT_NOTE' ? 400 : 200, {
            ...(kind.startsWith('STANDARD')
              ? { clearanceStatus: 'CLEARED' }
              : {
                  reportingStatus: kind === 'SIMPLIFIED_DEBIT_NOTE' ? 'NOT_REPORTED' : 'REPORTED',
                }),
          }),
        );
      },
      new Date('2026-12-15T06:00:00Z'),
    );
    expect(sent.map((entry) => entry.kind)).toEqual([...SAMPLE_KINDS]);
    expect(results.map((row) => row.passed)).toEqual([true, true, true, true, true, false]);
    const xml = sent.map((entry) => Buffer.from(entry.submission.invoice, 'base64').toString());
    expect(xml[0]).toContain(`>${FIRST_PREVIOUS_HASH}<`);
    expect(xml[1]).toContain(`>${sent[0]!.submission.invoiceHash}<`);
    expect(xml[0]).toContain('<cbc:ID>TEST-20261215-1</cbc:ID>');
    expect(xml[0]).toContain('<cbc:IssueTime>09:00:00</cbc:IssueTime>');
  });
});
