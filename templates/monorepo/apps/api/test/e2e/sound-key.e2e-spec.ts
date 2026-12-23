import { mysqlSoundKey, soundKey } from '@rawasi/arabic';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { engine } from '../../src/database/engine';
import { Prisma, PrismaClient } from '../../src/generated/prisma';
import { resetDatabase } from './harness';

/** Names as they come: both languages, marks, Persian letters, and what is no name. */
const CORPUS = [
  'أحمد العُتَيْبي',
  'Mohammed Al-Otaibi',
  'عبد الله بن عبدالعزيز آل سعود',
  'ABDULRAHMAN  alqahtani',
  'مح\u200cمد\u200f',
  'کریم یوسف',
  "Nu'man O’Brien",
  'Şule Ğüler Straße',
  'مؤسسة رئيس ٢٠٢٦',
  'd.o. (2) \\ % _ $1',
  '😀 Иван',
  '',
];

/**
 * A name is searched with `soundTerms` (@rawasi/arabic) and the database keeps how it sounds by its
 * own means (`rawasi_sound_key` in PostgreSQL, a generated column in MySQL): it is `soundKey`, or
 * names are not found.
 */
describe('the sound of a name the database keeps', () => {
  const prisma = new PrismaClient();
  beforeAll(() => resetDatabase(prisma));
  afterAll(() => prisma.$disconnect());

  const keyOf = async (sql: Prisma.Sql) => (await prisma.$queryRaw<{ found: string }[]>(sql))[0];
  it('gives what soundKey gives, for every kind of name', async () => {
    for (const name of CORPUS) {
      const row = await keyOf(
        engine() === 'mysql'
          ? Prisma.sql`SELECT ${Prisma.raw(mysqlSoundKey('t.x'))} AS found FROM (SELECT CAST(${name} AS CHAR) AS x) t`
          : Prisma.sql`SELECT rawasi_sound_key(${name}) AS found`,
      );
      expect(row?.found, JSON.stringify(name)).toBe(soundKey(name));
    }
  });

  it.runIf(engine() === 'postgresql')(
    'gives the same under the C collation, which knows no Arabic letters',
    async () => {
      for (const name of CORPUS) {
        const row = await keyOf(
          Prisma.sql`SELECT rawasi_sound_key(${name}::text COLLATE "C") AS found`,
        );
        expect(row?.found, JSON.stringify(name)).toBe(soundKey(name));
      }
    },
  );

  it('is kept beside a record as it is written, and as it changes', async () => {
    for (const [i, name] of CORPUS.entries()) {
      const email = `corpus${i}@example.com`;
      const made = await prisma.user.create({ data: { email, name, passwordHash: '-' } });
      expect(made.soundText, JSON.stringify(name)).toBe(soundKey(name));
      const renamed = await prisma.user.update({
        where: { id: made.id },
        data: { name: `${name} الحربي` },
      });
      expect(renamed.soundText).toBe(soundKey(`${name} الحربي`));
    }
  });
});
