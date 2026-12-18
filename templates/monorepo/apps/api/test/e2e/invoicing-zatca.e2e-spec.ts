import type { INestApplication } from '@nestjs/common';
import { SecretBox } from '@rawasi/server';
import { FatooraClient, SANDBOX_OTP } from '@rawasi/zatca';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLOCK, type Clock } from '../../src/common/clock';
import { PrismaService } from '../../src/database/prisma.service';
import { PrismaClient } from '../../src/generated/prisma';
import { sellerOf } from '../../src/modules/invoicing/seller';
import { ZATCA_UNITS, zatcaUnits } from '../../src/modules/invoicing/zatca';
import {
  bearer,
  createTestApp,
  resetDatabase,
  sent,
  signIn,
  // rawasi:feature organizations
  TEST_ORGANIZATION_ID,
  // rawasi:end organizations
} from './harness';

type State = {
  connected: boolean;
  live: boolean;
  allowedEnvironments: string[];
  runs: { environment: string; passed: boolean }[];
  lastConnect: { passed: boolean } | null;
};
type Invoice = {
  id: string;
  number: string;
  qr: string;
  zatca: { status: string; counter: number; errors: unknown[]; warnings: unknown[] };
};
const URL = '/api/v1/invoicing';

/** ZATCA's own sample taxpayer: the developer portal's certificate is issued for it. */
const SELLER = {
  legalName: 'Maximum Speed Tech Supply LTD',
  vatNumber: '399999999900003',
  crNumber: '1010010000',
  street: 'Prince Sultan',
  buildingNumber: '2322',
  additionalNumber: '1234',
  district: 'Al-Murabba',
  city: 'Riyadh',
  postalCode: '23333',
};
const UNIT = {
  organizationUnit: 'Riyadh Branch',
  commonName: 'TST-886431145-399999999900003',
  serial: 'ed22f1d8-e6a2-1118-9b58-d9a8f11e445f',
  location: 'RRRD2929',
  industry: 'Retail',
};
const BUSINESS = {
  name: 'Fatoora Samples LTD',
  vatNumber: '399999999800003',
  address: {
    street: 'Salah Al-Din',
    buildingNumber: '1111',
    additionalNumber: '2222',
    district: 'Al-Murooj',
    city: 'Riyadh',
    postalCode: '12222',
  },
};

/**
 * The whole path against ZATCA's developer portal: the unit connected with the portal's OTP and
 * tested, then invoices and a credit note issued, signed, and cleared or reported by ZATCA. It
 * reaches the internet: run it with ZATCA_SANDBOX=1, before releasing a change to invoicing.
 */
describe.skipIf(process.env.ZATCA_SANDBOX !== '1')(
  'invoicing with ZATCA (developer portal)',
  () => {
    const prisma = new PrismaClient();
    let app: INestApplication<App>;
    let owner: string;
    const http = () => request(app.getHttpServer());
    // The seller the tests act as: its unit's row is marked production below.
    const seller = sellerOf(
      // rawasi:feature organizations
      { organization: { id: TEST_ORGANIZATION_ID } },
      // rawasi:end organizations
    );

    beforeAll(async () => {
      await resetDatabase(prisma);
      // Every environment answered by the developer portal: once the unit is marked production
      // below, real documents are signed with the portal's certificate and sent there.
      app = await createTestApp((b) =>
        b.overrideProvider(ZATCA_UNITS).useFactory({
          inject: [PrismaService, SecretBox, CLOCK],
          factory: (db: PrismaService, secrets: SecretBox, now: Clock) =>
            zatcaUnits(db, secrets, now, () => new FatooraClient('sandbox')),
        }),
      );
      owner = (await signIn(app, 'admin@example.com')).accessToken;
      await http().put(`${URL}/seller`).set(bearer(owner)).send(SELLER).expect(200);
    });
    afterAll(async () => {
      await app?.close();
      await prisma.$disconnect();
    });

    it('connects the unit with the OTP and passes the test on the sandbox', async () => {
      await http()
        .put(`${URL}/zatca`)
        .set(bearer(owner))
        .send({ environment: 'sandbox', unit: UNIT })
        .expect(200);
      const connected = (
        await http()
          .post(`${URL}/zatca/connect`)
          .set(bearer(owner))
          .send({ otp: SANDBOX_OTP })
          .expect(200)
      ).body as State;
      expect(connected).toMatchObject({
        connected: true,
        live: false,
        lastConnect: { passed: true },
      });

      const tested = (await http().post(`${URL}/zatca/test`).set(bearer(owner)).expect(200))
        .body as State;
      expect(tested.runs.find((r) => r.environment === 'sandbox')?.passed).toBe(true);
      expect(tested.allowedEnvironments).toEqual(['sandbox', 'simulation']);
    }, 120_000);

    it('signs what it issues once live, and ZATCA clears and reports it', async () => {
      // Production, on the portal: no real taxpayer is ever reached from a test.
      const row = await prisma.zatcaUnitRow.findUniqueOrThrow({ where: { id: seller } });
      await prisma.zatcaUnitRow.update({
        where: { id: seller },
        data: { record: { ...(row.record as object), environment: 'production' } },
      });

      const issue = async (body: object) => {
        const draft = (
          await http().post(`${URL}/invoices`).set(bearer(owner)).send(body).expect(201)
        ).body as Invoice;
        return (
          await http().post(`${URL}/invoices/${draft.id}/issue`).set(bearer(owner)).expect(200)
        ).body as Invoice;
      };
      const simplified = await issue({
        buyer: {},
        lines: [{ name: 'Coffee', quantity: 2, unitPrice: 1_000 }],
      });
      expect(simplified.zatca).toMatchObject({ status: 'pending', counter: 1 });
      const standard = await issue({
        buyer: BUSINESS,
        lines: [
          { name: 'Consulting', quantity: 1, unitPrice: 100_000 },
          { name: 'Residential rent', quantity: 1, unitPrice: 300_000, vatCategory: 'E' },
        ],
        exemptions: { E: { code: 'VATEX-SA-30' } },
        paymentMeans: '30',
      });
      expect(standard.zatca.counter).toBe(2);
      const note = (
        await http()
          .post(`${URL}/invoices/${standard.id}/credit-notes`)
          .set(bearer(owner))
          .send({
            reason: 'Consulting refunded',
            lines: [{ name: 'Consulting', quantity: 1, unitPrice: 100_000 }],
          })
          .expect(201)
      ).body as Invoice;
      expect(note.zatca.counter).toBe(3);

      await sent(app); // the zatca-submit jobs have run
      const after = async (id: string) =>
        (await http().get(`${URL}/invoices/${id}`).set(bearer(owner)).expect(200)).body as Invoice;
      const [a, b, c] = [
        await after(simplified.id),
        await after(standard.id),
        await after(note.id),
      ];
      expect([a.zatca.status, b.zatca.status, c.zatca.status]).toEqual([
        'reported',
        'cleared',
        'cleared',
      ]);
      expect([a, b, c].flatMap((d) => [...d.zatca.errors, ...d.zatca.warnings])).toEqual([]);
      // A cleared document's XML and QR are ZATCA's own from then on.
      expect(b.qr).not.toBe(standard.qr);
      const xml = await http()
        .get(`${URL}/invoices/${standard.id}/xml`)
        .set(bearer(owner))
        .expect(200);
      expect(xml.headers['content-type']).toMatch(/application\/xml/);
    }, 120_000);
  },
);
