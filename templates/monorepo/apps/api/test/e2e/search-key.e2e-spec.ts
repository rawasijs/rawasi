import { searchKey } from '@rawasi/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';

/** What people type and paste: spellings, marks, ligatures, Persian letters, Latin, symbols. */
const CORPUS = [
  'أحمد العُتَيْبي',
  'مح\u200cمد\u200f',
  '\ufeff\u202bسارة\u202c',
  '\ufefb\ufe8e',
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
  'ﷺ ﷲ',
  'Ⅻ ﬁle ²',
  'إبراهيم آل ٱلشيخ',
  'x\u00a0y\u202fz',
  'it’s “quoted”',
  'Straße ÆØÅ',
  '',
];

/**
 * `rawasi_search_key` (the migration) and `searchKey` (@rawasi/shared) are one definition in two
 * places: the column Postgres keeps and what a search box sends must meet, whatever the collation.
 */
describe('rawasi_search_key', () => {
  const prisma = new PrismaClient();
  afterAll(() => prisma.$disconnect());

  it('gives what searchKey gives, for every kind of text', async () => {
    for (const text of CORPUS) {
      const [row] = await prisma.$queryRaw<
        { key: string }[]
      >`SELECT rawasi_search_key(${text}) AS key`;
      expect(row?.key, JSON.stringify(text)).toBe(searchKey(text));
    }
  });

  it('gives the same under the C collation, which knows no Arabic letters', async () => {
    for (const text of CORPUS) {
      const [row] = await prisma.$queryRaw<
        { key: string }[]
      >`SELECT rawasi_search_key(${text}::text COLLATE "C") AS key`;
      expect(row?.key, JSON.stringify(text)).toBe(searchKey(text));
    }
  });
});
