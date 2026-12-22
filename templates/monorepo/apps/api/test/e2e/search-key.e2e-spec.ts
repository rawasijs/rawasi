import { mysqlSearchKey, searchKey } from '@rawasi/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { engine } from '../../src/database/engine';
import { Prisma, PrismaClient } from '../../src/generated/prisma';
import { resetDatabase } from './harness';

/** What people type and paste: spellings, marks, Persian letters, Latin, symbols. */
const CORPUS = [
  'أحمد العُتَيْبي',
  'مح\u200cمد\u200f',
  '\ufeff\u202bسارة\u202c',
  'کریم یوسف',
  'فاتورة رقم ٢٠٢٦/١٢، «عاجل»!',
  'ÉCOLE Camry',
  'سيّارة الإسعاف',
  'فلتر-زيت, Camry!',
  '  مرحبا\t\nبك  ',
  'مؤسسة رئيس مستشفى',
  'a_b-c.d@e.com',
  '١٢٬٥٠٠٫٧٥ ر.س',
  '👨\u200d👩 أسرة',
  'إبراهيم آل ٱلشيخ',
  'x\u00a0y\u202fz',
  "it’s “quoted” \\ '",
  'Straße ÆØÅ',
  '',
  // One character for several, which only PostgreSQL's NFKC takes apart. (A PDF's «ﻻ» is plain
  // letters before any database sees it: cleanText.)
  ...(engine() === 'mysql' ? [] : ['\ufefb\ufe8e', 'ﷺ ﷲ', 'Ⅻ ﬁle ²']),
];

/**
 * A search box sends `searchKey` (@rawasi/shared) and the database keeps the column by its own
 * means (`rawasi_search_key` in PostgreSQL, a generated column in MySQL): the two must meet.
 */
describe('the search text the database keeps', () => {
  const prisma = new PrismaClient();
  beforeAll(() => resetDatabase(prisma));
  afterAll(() => prisma.$disconnect());

  const keyOf = async (sql: Prisma.Sql) => (await prisma.$queryRaw<{ found: string }[]>(sql))[0];
  it('gives what searchKey gives, for every kind of text', async () => {
    for (const text of CORPUS) {
      const row = await keyOf(
        engine() === 'mysql'
          ? // Told it is a text, which older versions do not take a value sent beside the SQL for.
            Prisma.sql`SELECT ${Prisma.raw(mysqlSearchKey('t.x'))} AS found FROM (SELECT CAST(${text} AS CHAR) AS x) t`
          : Prisma.sql`SELECT rawasi_search_key(${text}) AS found`,
      );
      expect(row?.found, JSON.stringify(text)).toBe(searchKey(text));
    }
  });

  it.runIf(engine() === 'postgresql')(
    'gives the same under the C collation, which knows no Arabic letters',
    async () => {
      for (const text of CORPUS) {
        const row = await keyOf(
          Prisma.sql`SELECT rawasi_search_key(${text}::text COLLATE "C") AS found`,
        );
        expect(row?.found, JSON.stringify(text)).toBe(searchKey(text));
      }
    },
  );

  it('is kept beside a record as it is written, and as it changes', async () => {
    for (const [i, name] of CORPUS.entries()) {
      const email = `corpus${i}@example.com`;
      const made = await prisma.user.create({ data: { email, name, passwordHash: '-' } });
      expect(made.searchText, JSON.stringify(name)).toBe(searchKey(`${name} ${email}`));
      const renamed = await prisma.user.update({
        where: { id: made.id },
        data: { name: `${name} أُخرى` },
      });
      expect(renamed.searchText).toBe(searchKey(`${name} أخرى ${email}`));
    }
  });
});
