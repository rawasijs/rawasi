import { openStages, readStages, type Letters, type Stage, type Step } from './sound-steps';

let stages: { read: readonly Stage[]; open: readonly Stage[] } | undefined;
const steps = () => (stages ??= { read: readStages(), open: openStages() });

const maps = new WeakMap<Letters, Map<string, string>>();
function lettersOf(letters: Letters): Map<string, string> {
  let map = maps.get(letters);
  if (!map) {
    map = new Map(letters.flatMap(([from, to]) => [...from].map((c) => [c, to] as const)));
    maps.set(letters, map);
  }
  return map;
}

function run(stages: readonly Stage[], input: string, stored: boolean): string {
  let text = input;
  for (const stage of stages) {
    if (stage === 'edges') {
      text = ` ${text.trim()} `;
    } else if ('letters' in stage) {
      const map = lettersOf(stage.letters);
      let next = '';
      for (const c of text) next += map.get(c) ?? c;
      text = next;
    } else if (stored || !stage.stored) {
      for (let i = 0; i < (stage.times ?? 1); i++)
        for (const [from, to] of stage.steps) text = text.replaceAll(from, to);
    }
  }
  return text;
}

/**
 * The words of a text as they are read, their choices still closed: «خالد» → `XALD`, "Khalid" →
 * `X{A|}L{Y|}D`. Spellings the rules read alike (Khalid, Khaled, Khaalid) give the same.
 */
export function readWords(input: string): string[] {
  return run(steps().read, input.normalize('NFKC'), false).split(' ').filter(Boolean);
}

/** The keys of one read word, the way with its long vowels first. */
export function openWord(word: string): string[] {
  return [...new Set(run(steps().open, ` ${word} `, false).split(' ').filter(Boolean))];
}

/**
 * How a text sounds, the same from Arabic and from English, for a column to be searched by:
 * «محمد العتيبي» and "Mohammed Alotaibi" both keep ` MHMD ` and ` ATYBY `. It is a key, not a text
 * to show: words between spaces, more than one for a word that can be read in more than one way.
 *
 * Beside `searchKey` (@rawasi/shared), which is how a text is spelled. Keep both columns: `searchKey`
 * finds what was typed, `soundKey` finds the name written in another way, or in the other
 * language. The database makes it itself: `SOUND_KEY_SQL`, `mysqlSoundKey`. Search it with
 * `soundTerms`.
 */
export function soundKey(input: string): string {
  return run(steps().open, run(steps().read, input.normalize('NFKC'), true), true);
}

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;

function postgresLine([from, to]: Step): string {
  if (typeof from === 'string') return `t := replace(t, ${quoted(from)}, ${quoted(to)});`;
  const replacement = quoted(to.replace(/\$(\d)/g, '\\$1'));
  return `t := regexp_replace(t, ${quoted(from.source)}, ${replacement}, 'g');`;
}

function postgresLines(stage: Stage): string[] {
  if (stage === 'edges') return ["t := ' ' || btrim(t) || ' ';"];
  if ('letters' in stage) {
    const pairs = [...lettersOf(stage.letters)];
    const [from, to] = [pairs.map(([c]) => c).join(''), pairs.map(([, c]) => c).join('')];
    return [`t := translate(t, ${quoted(from)}, ${quoted(to)});`];
  }
  const lines = stage.steps.map(postgresLine);
  if (!stage.times) return lines;
  return [`FOR i IN 1..${stage.times} LOOP`, ...lines.map((l) => `  ${l}`), 'END LOOP;'];
}

const postgresFunction = () => `CREATE OR REPLACE FUNCTION rawasi_sound_key(input text) RETURNS text
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE RETURNS NULL ON NULL INPUT AS $$
DECLARE t text := normalize(input, NFKC);
BEGIN
${[...steps().read, ...steps().open]
  .flatMap(postgresLines)
  .map((line) => `  ${line}`)
  .join('\n')}
  RETURN t;
END $$;`;

/**
 * `rawasi_sound_key(text)` for Postgres 13 or newer: `soundKey`, step for step, from the same
 * list. Put it in a migration, then keep a generated column with it:
 *
 *   sound_text text GENERATED ALWAYS AS (rawasi_sound_key(name || ' ' || name_en)) STORED
 *
 * The function's text is part of the package: when a version changes the steps, its changelog says
 * so, and a migration replaces the function and makes the column again.
 */
export const SOUND_KEY_SQL: string = /* @__PURE__ */ postgresFunction();

/** A pattern or its replacement as MySQL's string, each backslash written twice. */
const mysqlQuoted = (text: string) => quoted(text.replaceAll('\\', '\\\\'));

/**
 * What takes a pattern's place. MySQL writes a group `$1` and MariaDB `\1`, so one with a group is
 * written both ways, each in a comment only its own database reads.
 */
const mysqlReplacement = (to: string) =>
  /\$\d/.test(to)
    ? `/*!80000 ${mysqlQuoted(to)} *//*M! ${mysqlQuoted(to.replace(/\$(\d)/g, '\\$1'))} */`
    : mysqlQuoted(to);

/**
 * `soundKey` as one expression, the same for MySQL 8 and for MariaDB 10.6 or newer (their generated
 * columns cannot call a function of one's own). `sql` is the text it is made from: a column, a
 * CONCAT of several.
 *
 *   `sound_text` TEXT GENERATED ALWAYS AS (${mysqlSoundKey('`name`')}) STORED
 *
 * These databases have no NFKC, so a letter shape copied from a PDF («ﻻ») is not read: clean what
 * is saved with `cleanText` (@rawasi/shared).
 */
export function mysqlSoundKey(sql: string): string {
  const replaced = (text: string, [from, to]: Step): string => {
    if (typeof from === 'string') return `REPLACE(${text}, ${quoted(from)}, ${quoted(to)})`;
    const source = from.source.replace(/\\u([0-9a-f]{4})/g, '\\x{$1}');
    return `REGEXP_REPLACE(${text}, ${mysqlQuoted(source)}, ${mysqlReplacement(to)})`;
  };
  return [...steps().read, ...steps().open].reduce(
    (text, stage) => {
      if (stage === 'edges') return `CONCAT(' ', TRIM(${text}), ' ')`;
      const all: readonly Step[] =
        'letters' in stage
          ? [...lettersOf(stage.letters)].map(([from, to]): Step => [from, to])
          : Array.from({ length: stage.times ?? 1 }, () => stage.steps).flat();
      return all.reduce(replaced, text);
    },
    // Compared letter by letter: under a collation «أ» may be «ا», and a capital its small letter.
    `CONVERT(${sql} USING utf8mb4) COLLATE utf8mb4_bin`,
  );
}
