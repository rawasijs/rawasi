import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/database/prisma.service';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bearer,
  createTestApp,
  resetDatabase,
  sent,
  signIn,
  // rawasi:feature organizations
  OTHER_ORGANIZATION_ID,
  // rawasi:end organizations
  type ErrorBody,
} from './harness';

type Invoice = {
  id: string;
  kind: string;
  status: string;
  number: string | null;
  type: string;
  net: number;
  vatTotal: number;
  grandTotal: number;
  qr: string | null;
  creditable: number;
  creditNotes: { id: string; number: string }[];
  corrects: { id: string; number: string } | null;
  lines: { net: number; vatRate: number }[];
  zatca: { status: string };
};
const URL = '/api/v1/invoicing';

const SELLER = {
  legalName: 'شركة رواسي للتقنية',
  vatNumber: '300000000000003',
  crNumber: '1010010000',
  street: 'King Fahd Road',
  buildingNumber: '1234',
  additionalNumber: '5678',
  district: 'Al Olaya',
  city: 'Riyadh',
  postalCode: '12345',
};
const BUSINESS = {
  name: 'شركة المثال',
  vatNumber: '311111111111113',
  address: {
    street: 'Tahlia',
    buildingNumber: '1111',
    additionalNumber: '2222',
    district: 'Al Rawdah',
    city: 'Jeddah',
    postalCode: '23456',
  },
};
const DRAFT = {
  buyer: BUSINESS,
  lines: [
    { name: 'استشارة', quantity: 2, unitPrice: 10_000 },
    { name: 'إيجار سكني', quantity: 1, unitPrice: 50_000, vatCategory: 'E' },
  ],
  exemptions: { E: { code: 'VATEX-SA-30' } },
};

/** Tax invoices: drafts, issuing (numbers, QR), credit notes, each seller its own. */
describe('invoicing', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let owner: string;
  let viewer: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    owner = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
    other = (await signIn(app, 'other@example.com')).accessToken;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('writes a draft: lines, totals by ZATCA’s rules, a standard invoice to a business', async () => {
    const draft = (await http().post(`${URL}/invoices`).set(bearer(owner)).send(DRAFT).expect(201))
      .body as Invoice;
    expect(draft).toMatchObject({
      kind: 'invoice',
      status: 'draft',
      number: null,
      type: 'standard',
      net: 70_000,
      vatTotal: 3_000,
      grandTotal: 73_000,
      qr: null,
    });
    expect(draft.lines.map((l) => [l.net, l.vatRate])).toEqual([
      [20_000, 15],
      [50_000, 0],
    ]);

    // Saved again whole: a buyer without a VAT number makes it simplified.
    const saved = (
      await http()
        .patch(`${URL}/invoices/${draft.id}`)
        .set(bearer(owner))
        .send({ buyer: { name: 'أحمد' }, lines: [{ name: 'كتاب', quantity: 1.5, unitPrice: 333 }] })
        .expect(200)
    ).body as Invoice;
    expect(saved).toMatchObject({ type: 'simplified', net: 500, vatTotal: 75, grandTotal: 575 });

    await http().delete(`${URL}/invoices/${draft.id}`).set(bearer(owner)).expect(204);
    await http().get(`${URL}/invoices/${draft.id}`).set(bearer(owner)).expect(404);
  });

  it('refuses an untaxed line without ZATCA’s reason for it', async () => {
    const res = await http()
      .post(`${URL}/invoices`)
      .set(bearer(owner))
      .send({ ...DRAFT, exemptions: { E: { code: 'VATEX-SA-32' } } })
      .expect(400);
    expect(code(res)).toBe('INVOICING_EXEMPTION_INVALID');
    expect((res.body as ErrorBody).errors[0]!.field).toBe('exemptions.E');
  });

  it('lists ZATCA’s reasons for a category of untaxed lines, searched', async () => {
    const REASONS = `${URL}/invoices/exemption-reasons`;
    const reasons = async (query: string) =>
      (await http().get(`${REASONS}?${query}`).set(bearer(viewer)).expect(200)).body as {
        data: { id: string; label: string }[];
        meta: { total: number; limit: number };
      };
    expect((await reasons('category=E')).data).toContainEqual({
      id: 'VATEX-SA-30',
      label: 'التوريدات العقارية (السكنية)',
    });
    const page = await reasons('category=Z&page=2&limit=5');
    expect(page).toMatchObject({ meta: { total: 12, limit: 5 } });
    expect(page.data).toHaveLength(5);
    const found = await reasons(`category=Z&search=${encodeURIComponent('ادوية')}`);
    expect(found.data.map((r) => r.id)).toEqual(['VATEX-SA-35']);
    // Which reasons depends on the category: none is offered before it.
    await http().get(REASONS).set(bearer(viewer)).expect(400);
    await http().get(`${REASONS}?category=S`).set(bearer(viewer)).expect(400);
    await http().get(`${REASONS}?category=E`).expect(401);
  });

  it('issues only once the seller’s legal details are complete', async () => {
    const draft = (await http().post(`${URL}/invoices`).set(bearer(owner)).send(DRAFT).expect(201))
      .body as Invoice;
    const seller = (await http().get(`${URL}/seller`).set(bearer(owner)).expect(200)).body as {
      gaps: string[];
    };
    expect(seller.gaps).toEqual(['legalName', 'vatNumber', 'commercialRegistration', 'address']);
    expect(
      code(await http().post(`${URL}/invoices/${draft.id}/issue`).set(bearer(owner)).expect(422)),
    ).toBe('INVOICING_SELLER_INCOMPLETE');

    const saved = (await http().put(`${URL}/seller`).set(bearer(owner)).send(SELLER).expect(200))
      .body as { gaps: string[]; legalName: string };
    expect(saved).toMatchObject({ gaps: [], legalName: SELLER.legalName });
  });

  it('issues: the next number of the year, the QR; never changed after', async () => {
    const draft = (await http().post(`${URL}/invoices`).set(bearer(owner)).send(DRAFT).expect(201))
      .body as Invoice;
    const issued = (
      await http().post(`${URL}/invoices/${draft.id}/issue`).set(bearer(owner)).expect(200)
    ).body as Invoice;
    expect(issued.status).toBe('issued');
    expect(issued.number).toMatch(/^INV-\d{4}-000001$/);
    expect(issued.qr).toBeTruthy();
    expect(issued.zatca.status).toBe('off'); // no unit live with ZATCA
    expect(issued.creditable).toBe(73_000);

    expect(
      code(await http().post(`${URL}/invoices/${draft.id}/issue`).set(bearer(owner)).expect(409)),
    ).toBe('INVOICING_NOT_DRAFT');
    expect(
      code(
        await http()
          .patch(`${URL}/invoices/${draft.id}`)
          .set(bearer(owner))
          .send(DRAFT)
          .expect(409),
      ),
    ).toBe('INVOICING_NOT_DRAFT');
    expect(
      code(await http().delete(`${URL}/invoices/${draft.id}`).set(bearer(owner)).expect(409)),
    ).toBe('INVOICING_NOT_DRAFT');

    const second = (await http().post(`${URL}/invoices`).set(bearer(owner)).send(DRAFT).expect(201))
      .body as Invoice;
    const next = (
      await http().post(`${URL}/invoices/${second.id}/issue`).set(bearer(owner)).expect(200)
    ).body as Invoice;
    expect(next.number).toMatch(/^INV-\d{4}-000002$/);
  });

  it('corrects an issued invoice by credit notes, never past its total', async () => {
    const list = (
      await http()
        .get(`${URL}/invoices`)
        .query({ status: 'issued', kind: 'invoice' })
        .set(bearer(owner))
        .expect(200)
    ).body as { data: { id: string; number: string }[]; meta: { total: number } };
    expect(list.meta.total).toBe(2);
    const invoice = list.data.find((i) => i.number.endsWith('000001'))!;
    // By a part of its number, and by its buyer («شركة المثال») as people write the name.
    for (const [search, total] of [
      ['000001', 1],
      ['شركه المثال', 2],
      ['almithal', 2],
      ['Alofoq', 0],
    ] as const) {
      const found = (
        await http()
          .get(`${URL}/invoices`)
          .query({ status: 'issued', search })
          .set(bearer(viewer))
          .expect(200)
      ).body as { meta: { total: number } };
      expect(found.meta.total, search).toBe(total);
    }

    const note = (
      await http()
        .post(`${URL}/invoices/${invoice.id}/credit-notes`)
        .set(bearer(owner))
        .send({ reason: 'خصم متأخر', lines: [{ name: 'استشارة', quantity: 1, unitPrice: 10_000 }] })
        .expect(201)
    ).body as Invoice;
    expect(note).toMatchObject({
      kind: 'credit-note',
      status: 'issued',
      grandTotal: 11_500,
      corrects: { id: invoice.id, number: invoice.number },
    });
    expect(note.number).toMatch(/^CRN-\d{4}-000001$/);

    const after = (
      await http().get(`${URL}/invoices/${invoice.id}`).set(bearer(viewer)).expect(200)
    ).body as Invoice;
    expect(after.creditable).toBe(73_000 - 11_500);
    expect(after.creditNotes.map((n) => n.id)).toEqual([note.id]);

    // All its lines again would take back more than is left.
    const tooMuch = await http()
      .post(`${URL}/invoices/${invoice.id}/credit-notes`)
      .set(bearer(owner))
      .send({ reason: 'إلغاء' })
      .expect(409);
    expect(code(tooMuch)).toBe('INVOICING_CREDIT_TOO_LARGE');
    expect(
      code(
        await http()
          .post(`${URL}/invoices/${note.id}/credit-notes`)
          .set(bearer(owner))
          .send({ reason: 'x' })
          .expect(409),
      ),
    ).toBe('INVOICING_NOT_CREDITABLE');
  });

  it('makes the PDF of an issued document, and emails it with the PDF attached', async () => {
    const draft = (
      await http()
        .post(`${URL}/invoices`)
        .set(bearer(owner))
        .send({ ...DRAFT, buyer: { ...BUSINESS, email: 'Buyer@Example.com' } })
        .expect(201)
    ).body as Invoice;
    expect(
      code(await http().get(`${URL}/invoices/${draft.id}/pdf`).set(bearer(owner)).expect(409)),
    ).toBe('INVOICING_NOT_ISSUED');
    const issued = (
      await http().post(`${URL}/invoices/${draft.id}/issue`).set(bearer(owner)).expect(200)
    ).body as Invoice;

    const withPdf = Boolean(process.env.PDF_CHROMIUM_PATH);
    const pdf = await http()
      .get(`${URL}/invoices/${issued.id}/pdf`)
      .set(bearer(viewer))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(withPdf ? 200 : 503);
    if (withPdf) {
      expect(pdf.headers['content-type']).toBe('application/pdf');
      expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    }

    // Issued with the buyer's address: emailed at once; and again when asked, elsewhere.
    await http()
      .post(`${URL}/invoices/${issued.id}/send`)
      .set(bearer(owner))
      .send({ email: 'accounts@example.com' })
      .expect(202);
    const { emails } = await sent(app);
    const mine = emails.filter((e) => e.subject.includes(issued.number!));
    expect(mine.map((e) => e.to).sort()).toEqual(['accounts@example.com', 'buyer@example.com']);
    expect(mine[0]!.attachments?.map((a) => a.filename) ?? []).toEqual(
      withPdf ? [`${issued.number}.pdf`] : [],
    );
    await http().post(`${URL}/invoices/${issued.id}/send`).set(bearer(viewer)).send({}).expect(403);
  });

  it('lets a member read but not write or issue', async () => {
    await http().get(`${URL}/invoices`).set(bearer(viewer)).expect(200);
    await http().post(`${URL}/invoices`).set(bearer(viewer)).send(DRAFT).expect(403);
    await http().put(`${URL}/seller`).set(bearer(viewer)).send(SELLER).expect(403);
  });

  // rawasi:feature organizations
  it('keeps each organization’s invoices its own', async () => {
    const mine = (await http().get(`${URL}/invoices`).set(bearer(owner)).expect(200)).body as {
      data: { id: string }[];
    };
    const theirs = (
      await http().get(`${URL}/invoices`).set(bearer(other, OTHER_ORGANIZATION_ID)).expect(200)
    ).body as { meta: { total: number } };
    expect(theirs.meta.total).toBe(0);
    await http()
      .get(`${URL}/invoices/${mine.data[0]!.id}`)
      .set(bearer(other, OTHER_ORGANIZATION_ID))
      .expect(404);
    const seller = (
      await http().get(`${URL}/seller`).set(bearer(other, OTHER_ORGANIZATION_ID)).expect(200)
    ).body as { legalName: string };
    expect(seller.legalName).toBe('');
  });
  // rawasi:end organizations

  it('shows the ZATCA unit, not connected, on the sandbox first', async () => {
    const state = (await http().get(`${URL}/zatca`).set(bearer(owner)).expect(200)).body as {
      environment: string;
      connected: boolean;
      allowedEnvironments: string[];
    };
    expect(state).toMatchObject({
      environment: 'sandbox',
      connected: false,
      allowedEnvironments: ['sandbox'],
    });
    expect(
      code(
        await http()
          .put(`${URL}/zatca`)
          .set(bearer(owner))
          .send({ environment: 'production' })
          .expect(409),
      ),
    ).toBe('ZATCA_TEST_FIRST');
    expect(
      code(
        await http().post(`${URL}/zatca/connect`).set(bearer(owner)).send({ otp: '1' }).expect(422),
      ),
    ).toBe('ZATCA_UNIT_INCOMPLETE');
  });
});

/**
 * Issuing holds the seller's lock in a transaction, so all it reads must come through that
 * transaction. With one connection to the database, anything asking for a second waits for itself
 * until it fails: the same as many people issuing at once on a busy server.
 */
describe('invoicing at the same moment', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;

  beforeAll(async () => {
    await resetDatabase(prisma);
    const url = new globalThis.URL(process.env.DATABASE_URL!);
    url.searchParams.set('connection_limit', '1');
    app = await createTestApp((b) =>
      b.overrideProvider(PrismaService).useValue(new PrismaService({ datasourceUrl: url.href })),
    );
    await app.listen(0);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('issues every one, with the next numbers, each once', async () => {
    const http = () => request(app.getHttpServer());
    const owner = bearer((await signIn(app, 'admin@example.com')).accessToken);
    await http().put(`${URL}/seller`).set(owner).send(SELLER).expect(200);
    const drafts: string[] = [];
    for (let i = 0; i < 8; i++)
      drafts.push(
        ((await http().post(`${URL}/invoices`).set(owner).send(DRAFT).expect(201)).body as Invoice)
          .id,
      );

    const answers = await Promise.all(
      drafts.map((id) => http().post(`${URL}/invoices/${id}/issue`).set(owner)),
    );
    expect(answers.map((a) => a.status)).toEqual(drafts.map(() => 200));
    const numbers = answers.map((a) => Number((a.body as Invoice).number!.split('-')[2]));
    expect(numbers.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
