import { createConnection, type Connection } from 'mariadb';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nameEntries } from '../name-list';
import { mysqlSoundKey, SOUND_KEY_SQL, soundKey } from '../sound';
import { soundsLike, soundTerms } from '../sound-search';
import { COMPANIES, FAMILIES, LISTED, UNLISTED } from './spellings';

/*
 * What a database keeps is what the code looks for: the same key for the same text, letter for
 * letter. The tables are temporary, so they are gone when the connection ends.
 */

/** Random words of the letters and the parts the steps look at, the same ones each time. */
function randomTexts(count: number): string[] {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return Math.floor((seed / 0x80000000) * n);
  };
  const pick = <T>(list: readonly T[]) => list[random(list.length)]!;
  const arabic = [...'اأإآءبتةثجحخدذرزسشصضطظعغفقكلمنهويىؤئ'];
  const latin = [...'aeiouaeioubcdfghjklmnpqrstvwxyz'];
  const parts =
    'al el abd abdul abdel abu allah ullah uddin eddine eldin kh sh th dh gh oo ee ou ia iya ah ' +
    'at zh alal adh ath عبد عبدال ابو ال الله الدين آل اء اع ة ى اه الع';
  return Array.from({ length: count }, () => {
    const letters = pick([arabic, latin]);
    return Array.from({ length: 2 + random(10) }, () => {
      if (random(5) === 0) return pick(parts.split(' '));
      return random(7) === 0 ? pick([' ', '-', "'", '.', '  ']) : pick(letters);
    }).join('');
  });
}

const names = [...LISTED, ...UNLISTED, ...COMPANIES, ...FAMILIES].flatMap((n) => [
  ...n.arabic,
  ...n.english,
]);
const full = (i: number) => [i, i * 7, i * 13].map((at) => names[at % names.length]).join(' ');
const texts = [
  ...new Set([
    ...names,
    ...nameEntries().flatMap((n) => [n.arabic, ...n.english]),
    ...names.map((_, i) => full(i)),
    ...randomTexts(2500),
    ...["D'Arcy", 'ŠāḥBĀZ Ḫān', 'Müller Çelik', '٠٥٥ ١٢٣', '12/3 شارع', 'ســـعد', 'مُحَمَّد'],
    ...['أحمد\u200f', '😀 علي', 'Иван', 'C:\\temp\\علي', '$1 {A|B} \\1'],
    ...['a'.repeat(300), `${'محمدabdul'.repeat(20)} علي`],
    ...['محمد بن سعد العتيبي', 'Mohamed Al-Otaibi', 'العتيبي، محمد', 'Mohammed Ali Alharbi'],
  ]),
];

/** The texts each search finds, by the code. */
const searches = new Map(
  ['محمد العتيبي', 'Mohammed Alotaibi', 'خالد', 'khaled', 'abdul r', 'الحر', 'Ali'].map(
    (search) => [search, texts.filter((text) => soundsLike(text, search)).sort()],
  ),
);

/** The rows a search finds, by the conditions a repository would write. */
function where(search: string, param: (key: string) => string): string {
  return soundTerms(search)
    .map((keys) => keys.map((key) => `sound_text LIKE ${param(`%${key}%`)}`).join(' OR '))
    .map((any) => `(${any})`)
    .join(' AND ');
}

interface Server {
  /** Connects, and fills a table of the texts with a column the database makes. */
  open: () => Promise<void>;
  close: () => Promise<void>;
  keys: () => Promise<string[]>;
  find: (search: string) => Promise<string[]>;
}

function check(server: Server) {
  beforeAll(server.open, 60_000);
  afterAll(server.close);

  it('keeps the key the code makes', async () => {
    const keys = await server.keys();
    expect(keys).toHaveLength(texts.length);
    const different = texts.flatMap((text, i) =>
      keys[i] === soundKey(text) ? [] : [{ text, database: keys[i], code: soundKey(text) }],
    );
    expect(different).toEqual([]);
  });

  it('finds the rows the code finds', async () => {
    for (const [search, found] of searches) {
      expect(found.length, search).toBeGreaterThan(1);
      expect((await server.find(search)).sort(), search).toEqual(found);
    }
  });
}

const POSTGRES = process.env.ARABIC_TEST_DATABASE_URL;

describe.skipIf(!POSTGRES)('Postgres', () => {
  const db = new Client({ connectionString: POSTGRES });
  check({
    open: async () => {
      await db.connect();
      await db.query(SOUND_KEY_SQL);
      await db.query(`CREATE TEMPORARY TABLE sound_names (
        id serial PRIMARY KEY,
        name text,
        sound_text text GENERATED ALWAYS AS (rawasi_sound_key(name)) STORED
      )`);
      await db.query('INSERT INTO sound_names (name) SELECT unnest($1::text[])', [texts]);
    },
    close: () => db.end(),
    keys: async () => {
      const { rows } = await db.query<{ sound_text: string }>(
        'SELECT sound_text FROM sound_names ORDER BY id',
      );
      return rows.map((row) => row.sound_text);
    },
    find: async (search) => {
      const params: string[] = [];
      const conditions = where(search, (key) => `$${params.push(key)}`);
      const { rows } = await db.query<{ name: string }>(
        `SELECT name FROM sound_names WHERE ${conditions}`,
        params,
      );
      return rows.map((row) => row.name);
    },
  });
});

for (const [title, url] of [
  ['MySQL', process.env.ARABIC_TEST_MYSQL_URL],
  ['MariaDB', process.env.ARABIC_TEST_MARIADB_URL],
] as const)
  describe.skipIf(!url)(title, () => {
    let db: Connection;
    check({
      open: async () => {
        const { hostname, port, username, password, pathname } = new URL(url!);
        db = await createConnection({
          host: hostname,
          port: Number(port),
          user: username,
          password,
          database: pathname.slice(1),
          allowPublicKeyRetrieval: true,
        });
        await db.query(`CREATE TEMPORARY TABLE sound_names (
          id int AUTO_INCREMENT PRIMARY KEY,
          name text,
          sound_text text GENERATED ALWAYS AS (${mysqlSoundKey('`name`')}) STORED
        ) CHARACTER SET utf8mb4`);
        await db.batch(
          'INSERT INTO sound_names (name) VALUES (?)',
          texts.map((text) => [text]),
        );
      },
      // not there when it could not connect
      close: async () => db?.end(),
      keys: async () => {
        const rows: { sound_text: string }[] = await db.query(
          'SELECT sound_text FROM sound_names ORDER BY id',
        );
        return rows.map((row) => row.sound_text);
      },
      find: async (search) => {
        const params: string[] = [];
        const conditions = where(search, (key) => {
          params.push(key);
          return '?';
        });
        const rows: { name: string }[] = await db.query(
          `SELECT name FROM sound_names WHERE ${conditions}`,
          params,
        );
        return rows.map((row) => row.name);
      },
    });
  });
