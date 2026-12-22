import type { INestApplication } from '@nestjs/common';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import { readSheet, sheetChunks, type SheetFormat } from '@rawasi/spreadsheets';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { engine, uuid } from '../../src/database/engine';
import { newestFirst } from '../../src/database/newest-first';
import { Prisma, PrismaClient } from '../../src/generated/prisma';
import { SheetRegistry, type Sheet } from '../../src/modules/spreadsheets/sheet';
import { bearer, createTestApp, resetDatabase, signIn, type ErrorBody } from './harness';
// rawasi:feature organizations
import { OTHER_ORGANIZATION_ID, TEST_ORGANIZATION_ID } from './harness';
// rawasi:end organizations

/** What a module's create DTO says, its rules the import's too. */
class CreateOrderDto {
  @IsString() @MaxLength(20) number: string;
  @IsInt() @Min(0) amount: number;
  @IsOptional() @IsISO8601({ strict: true }) dueDate?: string | null;
  @IsBoolean() isPaid: boolean;
  @IsIn(['draft', 'sent']) status: 'draft' | 'sent';
  @IsOptional() @IsUUID() customerId?: string | null;
}

/** A module of the test's own: its tables are made here, and dropped after. */
const ORDERS: Sheet = {
  resource: 'e2e-orders',
  table: 'e2e_orders',
  dto: CreateOrderDto,
  columns: [
    {
      name: 'number',
      column: 'number',
      kind: 'string',
      label: { ar: 'رقم الطلب', en: 'Number' },
      required: true,
    },
    {
      name: 'amount',
      column: 'amount',
      kind: 'money',
      label: { ar: 'المبلغ', en: 'Amount' },
      required: true,
    },
    {
      name: 'dueDate',
      column: 'due_date',
      kind: 'date',
      label: { ar: 'تاريخ الاستحقاق', en: 'Due date' },
    },
    {
      name: 'isPaid',
      column: 'is_paid',
      kind: 'boolean',
      label: { ar: 'مدفوع', en: 'Paid' },
      required: true,
    },
    {
      name: 'status',
      column: 'status',
      kind: 'enum',
      enumType: 'E2eOrderStatus',
      label: { ar: 'الحالة', en: 'Status' },
      required: true,
      values: [
        { value: 'draft', label: { ar: 'مسودة', en: 'Draft' } },
        { value: 'sent', label: { ar: 'مرسل', en: 'Sent' } },
      ],
    },
    {
      name: 'customerId',
      column: 'customer_id',
      kind: 'ref',
      label: { ar: 'العميل', en: 'Customer' },
      ref: { table: 'e2e_customers', by: ['name'], scope: 'organization' },
    },
  ],
};

interface Import {
  id: string;
  status: string;
  progress: number;
  validRows: number;
  invalidRows: number;
  error: string | null;
  headers: string[];
  samples: string[][];
  columns: { field: string; column: number }[];
  fields: { name: string; label: string; required: boolean }[];
  preview: { line: number; values: string[] }[];
  problems: {
    line: number;
    field: string;
    label: string;
    value: string;
    code: string;
    message: string;
  }[];
}
interface Order {
  number: string;
  amount: bigint;
  due_date: Date | null;
  is_paid: boolean;
  status: string;
  customer: string | null;
  // rawasi:feature organizations
  organization_id: string;
  // rawasi:end organizations
}

const URL = '/api/v1/spreadsheets';
/** Whose the test's records are: the test organization's (or, without organizations, no one's). */
const ORGANIZATION = [
  // rawasi:feature organizations
  uuid(TEST_ORGANIZATION_ID),
  // rawasi:end organizations
  Prisma.sql`NULL`,
][0]!;
/** The module's tables, as its migration makes them on each engine. */
const TABLES = {
  postgresql: [
    `CREATE TYPE "E2eOrderStatus" AS ENUM ('draft', 'sent')`,
    `CREATE TABLE e2e_customers (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id uuid, name text NOT NULL)`,
    `CREATE TABLE e2e_orders (
      id uuid PRIMARY KEY,
      organization_id uuid,
      number text NOT NULL, amount bigint NOT NULL, due_date date, is_paid boolean NOT NULL,
      status "E2eOrderStatus" NOT NULL,
      customer_id uuid REFERENCES e2e_customers(id) ON DELETE RESTRICT,
      created_at timestamptz(3) NOT NULL, updated_at timestamptz(3) NOT NULL)`,
  ],
  mysql: [
    `CREATE TABLE e2e_customers (
      id char(36) PRIMARY KEY DEFAULT (uuid()),
      organization_id char(36), name varchar(255) NOT NULL
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    `CREATE TABLE e2e_orders (
      id char(36) PRIMARY KEY,
      organization_id char(36),
      number longtext NOT NULL, amount bigint NOT NULL, due_date date, is_paid boolean NOT NULL,
      status enum('draft', 'sent') NOT NULL,
      customer_id char(36),
      created_at datetime(3) NOT NULL, updated_at datetime(3) NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES e2e_customers(id) ON DELETE RESTRICT
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  ],
};
const HEADER = 'رقم الطلب,المبلغ,تاريخ الاستحقاق,مدفوع,الحالة,العميل';

/** CSV and Excel files into a module's list. */
describe('spreadsheets', () => {
  const prisma = new PrismaClient();
  const dir = mkdtempSync(join(tmpdir(), 'sheets-e2e-'));
  let app: INestApplication<App>;
  let owner: string;
  let viewer: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const drain = () => app.get<InlineJobQueue>(JOB_QUEUE).drain();
  const upload = (file: Buffer | string, name = 'orders.csv', token = owner) =>
    http()
      .post(`${URL}/imports`)
      .set(bearer(token))
      .field({ resource: ORDERS.resource })
      .attach('file', typeof file === 'string' ? Buffer.from(file) : file, name);
  const get = async (id: string) =>
    (await http().get(`${URL}/imports/${id}`).set(bearer(owner)).expect(200)).body as Import;
  const check = async (made: Import, columns = made.columns) => {
    await http()
      .put(`${URL}/imports/${made.id}/columns`)
      .set(bearer(owner))
      .send({ columns })
      .expect(200);
    await drain();
    return get(made.id);
  };
  const confirm = async (id: string) => {
    await http().post(`${URL}/imports/${id}/confirm`).set(bearer(owner)).expect(200);
    await drain();
    return get(id);
  };
  const bytes = (res: request.Test) =>
    res.buffer(true).parse((r, done) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => done(null, Buffer.concat(chunks)));
    });
  const orders = async () => {
    const rows = await prisma.$queryRaw<Order[]>`
      SELECT o.*, c.name AS customer FROM e2e_orders o
      LEFT JOIN e2e_customers c ON c.id = o.customer_id ORDER BY o.created_at DESC`;
    // MySQL's yes is a 1.
    return rows.map((o) => ({ ...o, is_paid: Boolean(o.is_paid) }));
  };
  const readBack = async (body: unknown, name: string) => {
    const path = join(dir, name);
    writeFileSync(path, body as Buffer);
    for await (const b of readSheet(path)) return b;
    throw new Error('no sheet');
  };

  beforeAll(async () => {
    await dropTables();
    for (const sql of TABLES[engine()]) await prisma.$executeRawUnsafe(sql);
    await resetDatabase(prisma);
    for (const name of ['شركة النور', 'مؤسسة أحمد', 'مكرر', 'مكرر']) await customer(name);
    // rawasi:feature organizations
    await prisma.$executeRaw`
      INSERT INTO e2e_customers (organization_id, name) VALUES (${uuid(OTHER_ORGANIZATION_ID)}, 'عميل غيرنا')`;
    // rawasi:end organizations
    app = await createTestApp();
    app.get(SheetRegistry).add(ORDERS);
    owner = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
    other = (await signIn(app, 'other@example.com')).accessToken;
  });
  const customer = (name: string) => prisma.$executeRaw`
    INSERT INTO e2e_customers (name, organization_id) VALUES (${name}, ${ORGANIZATION})`;
  const dropTables = async () => {
    for (const sql of [
      'DROP TABLE IF EXISTS e2e_orders',
      'DROP TABLE IF EXISTS e2e_customers',
      ...(engine() === 'postgresql' ? ['DROP TYPE IF EXISTS "E2eOrderStatus"'] : []),
    ])
      await prisma.$executeRawUnsafe(sql);
  };
  afterAll(async () => {
    await app.close();
    await dropTables();
    await prisma.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  });

  it('takes a file in, matches its columns, checks its rows with their lines, and saves the good ones', async () => {
    const made = (
      await upload(
        [
          'العميل,رقم الطلب,المبلغ بالريال,تاريخ الاستحقاق,مدفوع,الحالة',
          'شركة النور,أ-1,"١٬٢٥٠٫٥٠",15/01/2026,نعم,مسودة',
          'مؤسسه احمد,أ-2,30,,لا,sent',
          '',
          'لا أحد,رقم أطول من عشرين حرفًا بكثير,مجاني,2026-02-30,ربما,ملغاة',
          'مكرر,أ-3,-5,,,مسودة',
        ].join('\r\n'),
        'طلبات يناير.csv',
      ).expect(201)
    ).body as Import;
    expect(made).toMatchObject({
      status: 'mapping',
      fileName: 'طلبات يناير.csv',
      samples: expect.arrayContaining([
        ['شركة النور', 'أ-1', '١٬٢٥٠٫٥٠', '15/01/2026', 'نعم', 'مسودة'],
      ]) as unknown,
    });
    const matched = Object.fromEntries(made.columns.map((c) => [c.field, c.column]));
    expect(matched).toEqual({ customerId: 0, number: 1, dueDate: 3, isPaid: 4, status: 5 });

    // The amount's column has another name: checking says so, until it is matched by hand.
    const missing = await http()
      .put(`${URL}/imports/${made.id}/columns`)
      .set(bearer(owner))
      .send({ columns: made.columns })
      .expect(400);
    expect(code(missing)).toBe('SHEET_COLUMNS_MISSING');
    const checked = await check(made, [...made.columns, { field: 'amount', column: 2 }]);
    expect(checked).toMatchObject({ status: 'ready', progress: 100, validRows: 2, invalidRows: 2 });
    expect(checked.preview).toEqual([
      { line: 2, values: ['أ-1', '1250.50', '2026-01-15', 'نعم', 'مسودة', 'شركة النور'] },
      { line: 3, values: ['أ-2', '30.00', '', 'لا', 'مرسل', 'مؤسسه احمد'] },
    ]);
    expect(checked.problems.map((p) => [p.line, p.field, p.code])).toEqual([
      [5, 'amount', 'NOT_AN_AMOUNT'],
      [5, 'dueDate', 'NOT_A_DATE'],
      [5, 'isPaid', 'NOT_YES_OR_NO'],
      [5, 'status', 'NOT_ONE_OF'],
      [5, 'customerId', 'NOT_FOUND'],
      // The DTO's own rules, with the cells'.
      [5, 'number', 'TOO_LONG'],
      [6, 'customerId', 'MORE_THAN_ONE'],
      [6, 'amount', 'TOO_SMALL'],
    ]);
    expect(checked.problems[3]).toMatchObject({
      label: 'الحالة',
      value: 'ملغاة',
      message: 'القيم المقبولة: مسودة، مرسل',
    });
    expect(await orders()).toEqual([]);

    const refused = await bytes(
      http().get(`${URL}/imports/${made.id}/problems`).set(bearer(owner)),
    ).expect(200);
    const sheet = await readBack(refused.body, 'problems.xlsx');
    expect(sheet.headers).toEqual([...made.headers, 'ما يحتاج إصلاح', 'السطر']);
    expect(sheet.rows.map((r) => [r.cells[1], r.cells[7]])).toEqual([
      ['رقم أطول من عشرين حرفًا بكثير', 5],
      ['أ-3', 6],
    ]);

    expect(await confirm(made.id)).toMatchObject({ status: 'done', validRows: 2, preview: [] });
    expect(await orders()).toMatchObject([
      {
        number: 'أ-1',
        amount: 125_050n,
        due_date: new Date('2026-01-15T00:00:00Z'),
        is_paid: true,
        status: 'draft',
        customer: 'شركة النور',
        // rawasi:feature organizations
        organization_id: TEST_ORGANIZATION_ID,
        // rawasi:end organizations
      },
      { number: 'أ-2', amount: 3_000n, due_date: null, status: 'sent', customer: 'مؤسسة أحمد' },
    ]);
    // Done is done: the same file is not saved twice, its refused rows can still be downloaded.
    const again = await http()
      .post(`${URL}/imports/${made.id}/confirm`)
      .set(bearer(owner))
      .expect(409);
    expect(code(again)).toBe('INVALID_TRANSITION');
    await http().get(`${URL}/imports/${made.id}/problems`).set(bearer(owner)).expect(200);
    // rawasi:feature audit

    const log = await prisma.auditLog.findMany({ where: { entityType: ORDERS.resource } });
    expect(log).toMatchObject([
      { entityId: made.id, description: '+ 2 · طلبات يناير.csv', metadata: { rows: 2 } },
    ]);
    // rawasi:end audit
  });

  it('gives a template that comes back as it is, filled in', async () => {
    const res = await bytes(
      http().get(`${URL}/template`).query({ resource: ORDERS.resource }).set(bearer(owner)),
    ).expect(200);
    expect(res.headers['content-disposition']).toMatch(/^attachment;/);
    const template = await readBack(res.body, 'template.xlsx');
    expect(template.headers[0]).toBe('رقم الطلب *');
    const made = (await upload(res.body as Buffer, 'template.xlsx').expect(201)).body as Import;
    expect(made.columns).toHaveLength(ORDERS.columns.length);
    const checked = await check(made);
    expect(checked).toMatchObject({ status: 'ready', validRows: 0, invalidRows: 0 });
    // Nothing to save.
    await http().post(`${URL}/imports/${made.id}/confirm`).set(bearer(owner)).expect(409);
  });

  it('refuses a file it cannot read, with why', async () => {
    for (const [file, why] of [
      [Buffer.from('%PDF-1.7'), 'SHEET_TYPE_NOT_SUPPORTED'],
      [Buffer.from('\n\n'), 'SHEET_EMPTY'],
      [Buffer.from('PK\u0003\u0004 not a zip'), 'SHEET_UNREADABLE'],
    ] as const)
      expect(code(await upload(file).expect(400))).toBe(why);
    await http()
      .post(`${URL}/imports`)
      .set(bearer(owner))
      .field({ resource: ORDERS.resource })
      .expect(400);
    await http()
      .post(`${URL}/imports`)
      .set(bearer(owner))
      .field({ resource: 'nothing' })
      .attach('file', Buffer.from(HEADER), 'a.csv')
      .expect(404);
  });

  it('saves all of the rows or none: a customer deleted after the check stops them all', async () => {
    await customer('سيُحذف');
    const before = (await orders()).length;
    const made = (
      await upload(`${HEADER}\nب-1,1,,لا,مسودة,شركة النور\nب-2,1,,لا,مسودة,سيُحذف\n`).expect(201)
    ).body as Import;
    expect(await check(made)).toMatchObject({ validRows: 2, invalidRows: 0 });
    await prisma.$executeRaw`DELETE FROM e2e_customers WHERE name = 'سيُحذف'`;
    expect(await confirm(made.id)).toMatchObject({
      status: 'failed',
      error: 'SHEET_IMPORT_CONFLICT',
    });
    expect(await orders()).toHaveLength(before);
    // Checked again, the row says what changed.
    const again = await check(made);
    expect(again).toMatchObject({ status: 'ready', validRows: 1, invalidRows: 1 });
    expect(again.problems[0]).toMatchObject({ line: 3, code: 'NOT_FOUND' });
    await http().delete(`${URL}/imports/${made.id}`).set(bearer(owner)).expect(204);
    await http().get(`${URL}/imports/${made.id}`).set(bearer(owner)).expect(404);
    expect(await prisma.sheetImportRow.count({ where: { importId: made.id } })).toBe(0);
  });

  it('keeps an import its person’s, and needs both keys: importing, and adding to the module', async () => {
    const made = (await upload(`${HEADER}\nج-1,1,,لا,مسودة,\n`).expect(201)).body as Import;
    const list = await http()
      .get(`${URL}/imports`)
      .query({ resource: ORDERS.resource, limit: 1 })
      .set(bearer(owner))
      .expect(200);
    expect((list.body as { data: Import[] }).data.map((i) => i.id)).toEqual([made.id]);
    await http().get(`${URL}/imports`).expect(401);
    await upload(HEADER, 'a.csv', viewer).expect(403);
    // rawasi:feature organizations
    const theirs = bearer(other, OTHER_ORGANIZATION_ID);
    await http().get(`${URL}/imports/${made.id}`).set(theirs).expect(404);
    await http()
      .get(`${URL}/imports/${made.id}`)
      .set(bearer(owner, OTHER_ORGANIZATION_ID))
      .expect(404);
    const named = (await upload(`${HEADER}\nج-2,1,,لا,مسودة,عميل غيرنا\n`).expect(201))
      .body as Import;
    expect((await check(named)).problems[0]).toMatchObject({ code: 'NOT_FOUND' });
    // rawasi:end organizations
    expect(other).toBeTruthy();
  });

  /** A file of `n` orders, written as they are made. */
  async function ordersFile(n: number, format: SheetFormat): Promise<string> {
    function* rows() {
      for (let i = 1; i <= n; i++)
        yield {
          number: `و-${i}`,
          amount: i * 25,
          dueDate: '2026-01-15',
          isPaid: i % 2 === 0,
          status: i % 3 ? 'draft' : 'sent',
          customerId: i % 2 ? 'شركة النور' : 'مؤسسة أحمد',
        };
    }
    const path = join(dir, `${n}.${format}`);
    const file = await open(path, 'w');
    for await (const chunk of sheetChunks({
      format,
      name: 'طلبات',
      fields: ORDERS.columns,
      rows: rows(),
      locale: 'ar',
    }))
      await file.write(chunk as Uint8Array);
    await file.close();
    return path;
  }
  const importFile = async (path: string) => {
    const made = (
      await http()
        .post(`${URL}/imports`)
        .set(bearer(owner))
        .field({ resource: ORDERS.resource })
        .attach('file', path)
        .expect(201)
    ).body as Import;
    return { made, checked: await check(made) };
  };

  it('reads a list past its pages, newest first: the file’s own order', async () => {
    await prisma.$executeRaw`TRUNCATE e2e_orders`;
    const { made, checked } = await importFile(await ordersFile(2_500, 'xlsx'));
    expect(checked).toMatchObject({ status: 'ready', validRows: 2_500, invalidRows: 0 });
    expect(await confirm(made.id)).toMatchObject({ status: 'done' });
    // Some made at the same moment, across a page's end.
    await prisma.$executeRaw`
      UPDATE e2e_orders SET created_at = '2026-01-01' WHERE amount > ${900 * 25} AND amount <= ${1900 * 25}`;
    const read: string[] = [];
    const list = newestFirst(async (after, take) => {
      const { createdAt: at, id } = after;
      const where =
        at instanceof Date
          ? Prisma.sql`WHERE created_at = ${at} AND id < ${uuid(id!.lt)}`
          : at
            ? Prisma.sql`WHERE created_at < ${at.lt}`
            : Prisma.empty;
      const rows = await prisma.$queryRaw<{ id: string; created_at: Date; number: string }[]>`
        SELECT id, created_at, number FROM e2e_orders ${where}
        ORDER BY created_at DESC, id DESC LIMIT ${take}`;
      return rows.map((r) => ({ ...r, createdAt: r.created_at }));
    });
    for await (const row of list) read.push(row.number);
    expect(read).toHaveLength(2_500);
    expect(new Set(read).size).toBe(2_500);
    expect(read.slice(0, 3)).toEqual(['و-1', 'و-2', 'و-3']);
  });

  // MILLION_ROWS=1 pnpm test:e2e spreadsheets: the real thing, with its times and memory.
  for (const format of ['csv', 'xlsx'] satisfies SheetFormat[])
    it.runIf(process.env.MILLION_ROWS === '1')(
      `imports a million rows of ${format}`,
      async () => {
        await prisma.$executeRaw`TRUNCATE e2e_orders`;
        const path = await ordersFile(1_000_000, format);
        let peak = 0;
        const watch = setInterval(() => (peak = Math.max(peak, process.memoryUsage().rss)), 100);
        const clock = () => performance.now();
        let at = clock();
        const took = () => {
          const ms = clock() - at;
          at = clock();
          return `${(ms / 1000).toFixed(1)}s`;
        };
        const { made, checked } = await importFile(path);
        const checking = took();
        expect(checked).toMatchObject({ status: 'ready', validRows: 1_000_000, invalidRows: 0 });
        expect(await confirm(made.id)).toMatchObject({ status: 'done' });
        const saving = took();
        clearInterval(watch);
        const [saved] = await prisma.$queryRaw<
          { n: bigint }[]
        >`SELECT count(*) AS n FROM e2e_orders`;
        expect(saved?.n).toBe(1_000_000n);
        process.stdout.write(
          `${format}: upload and check ${checking}, save ${saving}, peak ${Math.round(peak / 1e6)} MB\n`,
        );
      },
      600_000,
    );
});
