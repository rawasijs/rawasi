import type { HtmlToPdf } from '@rawasi/invoicing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobQueue } from '@rawasi/nest-jobs';
// rawasi:feature audit
import type { IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { trashStub } from '../../trash/tests/trash.stub';
import type { Db } from '../../../database/prisma.service';
import type { SaveTaxInvoiceDto } from '../dto/invoice.dto';
import { TaxInvoicesService } from '../tax-invoices.service';
import type {
  IInvoicingRepository,
  InvoiceData,
  InvoiceRow,
  SellerRow,
} from '../interfaces/invoicing.repository.interface';
import { SEND_TAX_INVOICE } from '../jobs/send-invoice.job';
import { ZATCA_SUBMIT } from '../jobs/zatca-submit.job';
import type { ZatcaUnits } from '../zatca';

const SELLER: SellerRow = {
  id: 's1',
  legalName: 'شركة رواسي',
  nameEn: null,
  vatNumber: '300000000000003',
  crNumber: '1010010000',
  street: 'King Fahd',
  buildingNumber: '1234',
  additionalNumber: '5678',
  district: 'Olaya',
  city: 'Riyadh',
  postalCode: '12345',
  updatedAt: new Date(0),
};
const NOW = new Date('2026-12-31T22:00:00Z'); // 1 January 2027 in Riyadh
const DRAFT: SaveTaxInvoiceDto = {
  buyer: { name: ' أحمد ', address: { city: ' ' } },
  lines: [{ name: 'كتاب', quantity: 2, unitPrice: 5_000 }],
};

/** The transaction `issuing` runs in. */
const TX = {} as Db;

/** The repository in memory: enough to see what the service writes. */
function memoryRepo() {
  const rows = new Map<string, InvoiceRow>();
  const counters = new Map<string, number>();
  let seller: SellerRow | null = SELLER;
  let n = 0;
  const shape = (row: InvoiceRow): InvoiceRow => ({
    ...row,
    corrects: row.correctsId
      ? { id: row.correctsId, number: rows.get(row.correctsId)!.number }
      : null,
    corrections: [...rows.values()]
      .filter((r) => r.correctsId === row.id)
      .map(({ id, number, status, grandTotal }) => ({ id, number, status, grandTotal })),
  });
  const repo: IInvoicingRepository = {
    issuing: (_s, work) => work(TX),
    seller: vi.fn(() => Promise.resolve(seller)),
    saveSeller: () => Promise.resolve(SELLER),
    list: () => Promise.resolve({ rows: [...rows.values()].map(shape), total: rows.size }),
    find: (_s, id) => Promise.resolve(rows.has(id) ? shape(rows.get(id)!) : null),
    create: (sellerId, data: InvoiceData) => {
      const id = `i${++n}`;
      const row = {
        id,
        sellerId,
        number: null,
        exemptions: null,
        notes: null,
        paymentMeans: '10',
        net: 0,
        vatTotal: 0,
        grandTotal: 0,
        issuedAt: null,
        issuedById: null,
        correctsId: null,
        correctionReason: null,
        qr: null,
        zatcaUuid: null,
        zatcaCounter: null,
        zatcaHash: null,
        zatcaXml: null,
        zatcaStatus: 'off',
        zatcaErrors: null,
        zatcaSentAt: null,
        createdAt: NOW,
        updatedAt: NOW,
        ...data,
      } as unknown as InvoiceRow;
      rows.set(id, row);
      return Promise.resolve(shape(row));
    },
    update: (_s, id, data) => {
      rows.set(id, { ...rows.get(id)!, ...(data as Partial<InvoiceRow>) });
      return Promise.resolve(shape(rows.get(id)!));
    },
    delete: (_s, id) => Promise.resolve(void rows.delete(id)),
    nextNumber: (_s, series, period) => {
      const key = `${series}-${period}`;
      counters.set(key, (counters.get(key) ?? 0) + 1);
      return Promise.resolve(counters.get(key)!);
    },
    person: () => Promise.resolve(null),
    lastSigned: () => {
      const last = [...rows.values()]
        .filter((r) => r.zatcaCounter !== null)
        .sort((a, b) => b.zatcaCounter! - a.zatcaCounter!)[0];
      return Promise.resolve(
        last ? { counter: last.zatcaCounter!, invoiceHash: last.zatcaHash } : null,
      );
    },
  };
  return { repo, rows, setSeller: (s: SellerRow | null) => (seller = s) };
}

describe('TaxInvoicesService', () => {
  let memory: ReturnType<typeof memoryRepo>;
  let unit: { isLive: ReturnType<typeof vi.fn>; sign: ReturnType<typeof vi.fn> };
  let units: ReturnType<typeof vi.fn>;
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  let pdf: { render: ReturnType<typeof vi.fn> } | null;
  let service: TaxInvoicesService;
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit

  beforeEach(() => {
    memory = memoryRepo();
    unit = {
      isLive: vi.fn().mockResolvedValue(false),
      sign: vi.fn((doc: { counter: number }) =>
        Promise.resolve({
          xml: `<xml ${doc.counter}/>`,
          invoiceHash: `h${doc.counter}`,
          qr: 'QR2',
        }),
      ),
    };
    units = vi.fn(() => unit);
    jobs = { enqueue: vi.fn() };
    pdf = { render: vi.fn().mockResolvedValue(new Uint8Array([37, 80, 68, 70])) };
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
    service = new TaxInvoicesService(
      memory.repo,
      units as unknown as ZatcaUnits,
      jobs as unknown as JobQueue,
      () => NOW,
      pdf as unknown as HtmlToPdf,
      // rawasi:feature audit
      audit as unknown as IAuditTrail,
      // rawasi:end audit
      // rawasi:feature webhooks
      { kind: vi.fn(), happened: vi.fn() },
      // rawasi:end webhooks
      trashStub(),
    );
  });

  it('keeps a draft’s buyer without its blank parts, and works its totals out', async () => {
    const draft = await service.create('s1', DRAFT);
    expect(draft.buyer).toEqual({ name: 'أحمد' });
    expect(draft).toMatchObject({ status: 'draft', type: 'simplified', grandTotal: 11_500 });
    // rawasi:feature audit
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'created' }));
    // rawasi:end audit
  });

  it('numbers by the year in Riyadh, with the five-tag QR while the unit is not live', async () => {
    const draft = await service.create('s1', DRAFT);
    const issued = await service.issue('s1', draft.id, 'u1');
    expect(issued).toMatchObject({ status: 'issued', number: 'INV-2027-000001' });
    expect(issued.qr).toBeTruthy();
    expect(issued.zatca.status).toBe('off');
    expect(unit.sign).not.toHaveBeenCalled();
    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it('reads the seller and its unit in the transaction it issues in', async () => {
    unit.isLive.mockResolvedValue(true);
    const draft = await service.create('s1', DRAFT);
    await service.issue('s1', draft.id, null);
    // A second connection, asked for while holding the seller's lock, may never come.
    expect(memory.repo.seller).toHaveBeenCalledWith('s1', TX);
    expect(units.mock.calls).toEqual([['s1', TX]]);
  });

  it('refuses to issue while the seller’s details miss a part', async () => {
    memory.setSeller({ ...SELLER, vatNumber: '' });
    const draft = await service.create('s1', DRAFT);
    await expect(service.issue('s1', draft.id, null)).rejects.toMatchObject({
      response: {
        errors: [{ code: 'INVOICING_SELLER_INCOMPLETE', meta: { gaps: ['vatNumber'] } }],
      },
    });
  });

  it('once live, signs each document next in the chain and sends it after the commit', async () => {
    unit.isLive.mockResolvedValue(true);
    const first = await service.issue('s1', (await service.create('s1', DRAFT)).id, 'u1');
    const second = await service.issue('s1', (await service.create('s1', DRAFT)).id, 'u1');
    expect(first.zatca).toMatchObject({ status: 'pending', counter: 1 });
    expect(second.zatca.counter).toBe(2);
    expect(first.qr).toBe('QR2');
    const docs = unit.sign.mock.calls.map(([doc]) => doc as { previousHash: string; type: string });
    expect(docs[1]!.previousHash).toBe('h1');
    expect(docs[0]!.type).toBe('SIMPLIFIED');
    expect(jobs.enqueue).toHaveBeenCalledWith(
      ZATCA_SUBMIT,
      { sellerId: 's1', invoiceId: first.id },
      { dedupeKey: first.id },
    );
  });

  it('corrects by credit notes that name the invoice, never past its total', async () => {
    unit.isLive.mockResolvedValue(true);
    const invoice = await service.issue('s1', (await service.create('s1', DRAFT)).id, null);
    const note = await service.creditNote(
      's1',
      invoice.id,
      { reason: 'مرتجع', lines: [{ name: 'كتاب', quantity: 1, unitPrice: 5_000 }] },
      null,
    );
    expect(note).toMatchObject({
      kind: 'credit-note',
      number: 'CRN-2027-000001',
      grandTotal: 5_750,
      corrects: { id: invoice.id, number: 'INV-2027-000001' },
    });
    const signed = unit.sign.mock.calls[1]![0] as { kind: string; corrects: unknown };
    expect(signed).toMatchObject({
      kind: 'CREDIT_NOTE',
      corrects: { number: 'INV-2027-000001', reason: 'مرتجع' },
    });
    expect((await service.get('s1', invoice.id)).creditable).toBe(5_750);
    await expect(
      service.creditNote('s1', invoice.id, { reason: 'كل شيء' }, null),
    ).rejects.toMatchObject({
      response: { errors: [{ code: 'INVOICING_CREDIT_TOO_LARGE', meta: { left: 5_750 } }] },
    });
  });

  it('never changes, deletes or issues again an issued document', async () => {
    const issued = await service.issue('s1', (await service.create('s1', DRAFT)).id, null);
    for (const attempt of [
      service.update('s1', issued.id, DRAFT),
      service.remove('s1', issued.id),
      service.issue('s1', issued.id, null),
    ])
      await expect(attempt).rejects.toMatchObject({
        response: { errors: [{ code: 'INVOICING_NOT_DRAFT' }] },
      });
  });

  it('sends again only a document waiting for ZATCA, and serves its XML', async () => {
    const off = await service.issue('s1', (await service.create('s1', DRAFT)).id, null);
    await expect(service.resend('s1', off.id)).rejects.toMatchObject({
      response: { errors: [{ code: 'INVOICING_NOT_PENDING' }] },
    });
    await expect(service.xml('s1', off.id)).rejects.toMatchObject({ status: 404 });
    unit.isLive.mockResolvedValue(true);
    const signed = await service.issue('s1', (await service.create('s1', DRAFT)).id, null);
    jobs.enqueue.mockClear();
    await service.resend('s1', signed.id);
    expect(jobs.enqueue).toHaveBeenCalledTimes(1);
    expect(await service.xml('s1', signed.id)).toEqual({
      name: 'INV-2027-000002.xml',
      xml: '<xml 1/>',
    });
  });
  it('makes the PDF of an issued document only, and only with Chromium', async () => {
    const draft = await service.create('s1', DRAFT);
    await expect(service.pdf('s1', draft.id)).rejects.toMatchObject({
      response: { errors: [{ code: 'INVOICING_NOT_ISSUED' }] },
    });
    await service.issue('s1', draft.id, null);
    expect(await service.pdf('s1', draft.id)).toMatchObject({ name: 'INV-2027-000001.pdf' });
    const html = pdf!.render.mock.calls[0]![0] as string;
    expect(html).toContain('INV-2027-000001');
    expect(html).toContain('شركة رواسي');
  });

  it('emails the buyer an issued invoice: at once when it names their address, or when asked', async () => {
    const issued = await service.issue(
      's1',
      (
        await service.create('s1', {
          ...DRAFT,
          buyer: { name: 'أحمد', email: 'Ahmad@Example.com' },
        })
      ).id,
      null,
    );
    expect(jobs.enqueue).toHaveBeenCalledWith(
      SEND_TAX_INVOICE,
      { sellerId: 's1', invoiceId: issued.id, email: 'ahmad@example.com' },
      { dedupeKey: `${issued.id}:ahmad@example.com` },
    );
    const other = await service.issue('s1', (await service.create('s1', DRAFT)).id, null);
    await expect(service.send('s1', other.id)).rejects.toMatchObject({
      response: { errors: [{ code: 'INVOICING_NO_EMAIL', field: 'email' }] },
    });
    expect(await service.send('s1', other.id, 'b@example.com')).toEqual({ email: 'b@example.com' });
  });
});
