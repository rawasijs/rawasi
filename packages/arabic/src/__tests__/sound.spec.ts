import { createHash } from 'node:crypto';
import { searchKey } from '@rawasi/shared';
import { describe, expect, it } from 'vitest';
import { mysqlSoundKey, SOUND_KEY_SQL, soundKey } from '../sound';
import { soundsLike, soundTerms } from '../sound-search';
import { openStages, readStages, type Step } from '../sound-steps';
import { COMPANIES, FAMILIES, LISTED, UNLISTED, type Spellings } from './spellings';

describe('soundKey', () => {
  it('gives an Arabic word one key, with its long vowels', () => {
    expect(soundKey('خالد')).toBe(' XALD ');
    expect(soundKey('محمد العتيبي')).toBe(' MHMD ATYBY ');
    expect(soundKey('سعيد سعد سعود')).toBe(' SYD SD SWD ');
  });

  it('gives an English word a key for each way it can be read', () => {
    expect(soundKey('Khalid').trim().split(' ')).toEqual(['XALYD', 'XLYD', 'XALD', 'XLD']);
    expect(soundKey('Mohammed Alotaibi')).toContain(' MHMD ');
    expect(soundKey('Mohammed Alotaibi')).toContain(' ATYBY ');
  });

  it('reads a name the same however it is spaced, vowelled or shaped', () => {
    for (const [a, b] of [
      ['عبد الله', 'عبدالله'],
      ['عبد الرحمن', 'عبدالرحمان'],
      ['أبو بكر', 'ابوبكر'],
      ['نور الدين', 'نورالدين'],
      ['سعد الله', 'سعدالله'],
      ['إبراهيم', 'ابراهيم'],
      ['مُحَمَّد', 'محمد'],
      ['محـــمد\u200f', 'محمد'],
      ['ﻣﺤﻤﺪ', 'محمد'],
      ['مصطفي', 'مصطفى'],
      ['الدوسري', 'دوسري'],
      ['آل سعود', 'سعود'],
      ['Abd Al-Rahman', 'abdulrahman'],
      ['ʿAbd al-Raḥmān', 'Abdulrahman'],
      ['Al-Otaibi', 'alotaibi'],
      ["Mu'taz", 'Mutaz'],
      ['Nour El-Din', 'Nour Eldin'],
    ])
      expect(soundKey(a!), `${a} ${b}`).toBe(soundKey(b!));
  });

  it('keeps the second part of an عبد name as a word of its own', () => {
    expect(soundsLike('عبدالرحمن', 'الرحمن')).toBe(true);
    expect(soundsLike('Abdulaziz', 'عزيز')).toBe(true);
  });

  it('stays small whatever it is given', () => {
    expect(soundKey('ae'.repeat(50_000)).length).toBeLessThan(64 * 33);
    expect(soundKey('abdulrahman'.repeat(3))).toBe(soundKey('abdulrahman'.repeat(9)));
  });

  it('keeps digits, and answers a text with no letter with no word', () => {
    expect(soundKey('شقة ١٢')).toMatch(/ 12 $/);
    expect(soundKey('')).toBe(' ');
    expect(soundKey(' — ')).toBe(' ');
    expect(soundKey('Иван')).toBe(' ');
  });
});

describe('the steps', () => {
  const steps = [...readStages(), ...openStages()].flatMap((stage): readonly Step[] =>
    typeof stage === 'object' && 'steps' in stage ? stage.steps : [],
  );
  const patterns = steps.map(([from]) => from).filter((from) => typeof from !== 'string');

  it('are the ones the columns in use were made with', () => {
    // Another hash means every project's column is out of step with its code until a migration
    // replaces the function and makes the column again: say so in the changeset, then change it here.
    const sql = `${SOUND_KEY_SQL}\n${mysqlSoundKey('t')}`;
    expect(createHash('sha256').update(sql).digest('hex').slice(0, 16)).toBe('da3d5715357df6be');
  });

  it('stay under the patterns Postgres keeps compiled, with room for the ones a project has', () => {
    expect(patterns.length).toBeLessThanOrEqual(24);
  });

  it('keep to what the four engines read alike', () => {
    for (const { source } of patterns) {
      expect(source).not.toMatch(/\(\?<|\\[dwsb]|\\p/);
      // a lookahead without a group or a reference to one inside it (Postgres has neither)
      for (const [ahead] of source.matchAll(/\(\?=(?:[^()]|\([^()]*\))*\)/g))
        expect(ahead).not.toMatch(/\\\d|\((?!\?)/);
    }
    for (const [from, to] of steps) if (typeof from === 'string') expect(to).not.toContain('$');
  });
});

/** What a search in one language does not find of the other, both ways. */
const lost = (names: readonly Spellings[]) =>
  names.flatMap(({ arabic, english }) =>
    arabic.flatMap((a) =>
      english.flatMap((e) => [
        ...(soundsLike(a, e) ? [] : [`${e} ↛ ${a}`]),
        ...(soundsLike(e, a) ? [] : [`${a} ↛ ${e}`]),
      ]),
    ),
  );

describe('soundsLike', () => {
  it('finds every spelling of a listed name from every other one', () => {
    const missed = LISTED.flatMap(({ arabic, english }) => {
      const all = [...arabic, ...english];
      return all.flatMap((text) =>
        all.filter((search) => !soundsLike(text, search)).map((search) => `${search} ↛ ${text}`),
      );
    });
    expect(missed).toEqual([]);
  });

  it('finds most names that are not in the list by the rules alone', () => {
    const asked = UNLISTED.reduce(
      (n, { arabic, english }) => n + arabic.length * english.length,
      0,
    );
    const missed = lost(UNLISTED);
    expect(missed.length / (asked * 2), missed.join('\n')).toBeLessThan(0.03);
  });

  it('finds the words companies and places are called by', () => {
    expect(lost(COMPANIES)).toEqual([]);
    // Beside another word, as they are written.
    for (const [text, search] of [
      ['شركة واحة الندى للمقاولات', 'Wahat Al Nada'],
      ['Wahat Alnada Contracting Company', 'واحة الندى'],
      ['روضة سدير', 'Rawdat Sudair'],
      ['وادي الدواسر', 'Wadi Aldawasir'],
      ['جمعية البر الخيرية', 'Jameyat Al Birr'],
      ['علي اليماني', 'Ali Alyamani'],
    ] as const)
      expect(soundsLike(text, search), `${search} → ${text}`).toBe(true);
  });

  it('finds a family however its article is written', () => {
    expect(lost(FAMILIES)).toEqual([]);
  });

  it('keeps apart names that are close', () => {
    for (const [a, b] of [
      ['محمد', 'محمود'],
      ['محمد', 'Mahmoud'],
      ['محمود', 'Mohammed'],
      ['أحمد', 'حمد'],
      ['أحمد', 'Hamad'],
      ['حامد', 'حمد'],
      ['سعد', 'سعيد'],
      ['سعيد', 'سعود'],
      ['سعد', 'Suad'],
      ['علي', 'Elias'],
      ['إلياس', 'Ali'],
      ['عمر', 'عامر'],
      ['عمر', 'Amr'],
      ['عمار', 'Omar'],
      ['عبدالله', 'عبدالهادي'],
      ['عبدالهادي', 'Abdullah'],
      ['عبدالرحمن', 'Abdulrahim'],
      ['منير', 'Munirah'],
      ['خالد', 'خليل'],
      ['زيد', 'زياد'],
      ['العتيبي', 'الثبيتي'],
      ['العلي', 'Al Alyani'],
    ])
      expect(soundsLike(a!, b!), `${b} should not find ${a}`).toBe(false);
  });

  it('asks for every word typed, in any order, and lets بن go', () => {
    const name = 'محمد بن عبدالله بن سعد القحطاني';
    for (const search of ['Mohammed Alqahtani', 'qahtani mohamed', 'محمد بن سعد', 'saad bin mohd'])
      expect(soundsLike(name, search), search).toBe(true);
    expect(soundsLike(name, 'Mohammed Alharbi')).toBe(false);
  });
});

describe('soundTerms', () => {
  it('looks a listed name up as that name', () => {
    expect(soundTerms('Khaled')).toEqual([[' XALD ']]);
    expect(soundTerms('خالد')).toEqual([[' XALD ']]);
    // two names are spelled so
    expect(soundTerms('Zaid')).toEqual([[' ZYD ', ' ZAYD ']]);
  });

  it('finds a word while it is still being typed', () => {
    for (const [name, ...typed] of [
      ['فاطمة', 'fati', 'fatim', 'fatima'],
      ['محمد', 'moh', 'moha', 'moham', 'mohamm', 'mohamme', 'mohammed'],
      [
        'عبدالرحمن',
        'abdul',
        'abdulr',
        'abdulra',
        'abdulrah',
        'abdulrahman',
        'abdul r',
        'abdul rah',
      ],
      ['محمد العتيبي', 'mohammed o', 'mohammed ot', 'mohammed otai', 'mohammed otaibi'],
      ['محمد العتيبي', 'mohammed al', 'mohammed alo', 'mohammed alot', 'mohammed al-otai'],
      ['خالد الحربي', 'alhar', 'alharb', 'alharbi', 'khalid alh', 'khalid alha', 'el harb'],
      ['راشد', 'ras', 'rash', 'rashe', 'rashed'],
      ['Mohammed Alzahrani', 'محمد', 'محمد زهر', 'محمد الزه', 'الزهر', 'زهران', 'زهراني'],
      ['Khalid Alharbi', 'خالد ال', 'خالد الح', 'خالد الحر', 'الحرب', 'حربي'],
    ] as const)
      for (const search of typed)
        expect(soundsLike(name, search), `${search} → ${name}`).toBe(true);
  });

  it('asks for a short word whole, so it does not find the start of every other', () => {
    expect(soundTerms('مي')).toEqual([[' MY ']]);
    expect(soundsLike('ميسرة', 'مي')).toBe(false);
  });

  it('never gives a list without a key: Prisma reads an empty OR as every row', () => {
    const letters = [...'abcdefghijklmnopqrstuvwxyz', ...'ابتثجحخدذرزسشصضطظعغفقكلمنهويءىةأإآؤئ'];
    const typed = letters.flatMap((a) => [a, `محمد ${a}`, ...letters.map((b) => a + b)]);
    for (const search of [...typed, '٣', '1a', 'ß', '你好', 'ـ', 'ﷺ', '😀 علي', 'علي Ж'])
      for (const wide of [false, true])
        for (const keys of soundTerms(search, { wide })) {
          expect(keys, search).not.toHaveLength(0);
          for (const key of keys) expect(key, search).toMatch(/^(?: [A-Z0-9]+ ?|\?)$/);
        }
  });

  it('gives no list for nothing, and a key no row has for what it does not read', () => {
    // What `searchKey` takes for nothing typed is every row there, and here.
    for (const search of ['', ' - ', '@', '%', "'"]) {
      expect(searchKey(search), search).toBe('');
      expect(soundTerms(search), search).toEqual([]);
      expect(soundsLike('محمد', search), search).toBe(true);
    }
    for (const search of ['Иван', '你好', '😀']) {
      expect(soundTerms(search), search).toEqual([['?']]);
      expect(soundsLike('محمد', search), search).toBe(false);
    }
  });

  it('gives a list for whatever has a letter or a digit, however short or repeated', () => {
    const letters = [...'ابتثجحخدذرزسشصضطظعغفقكلمنهوياabcdefghijklmnopqrstuvwxyz07'];
    const short = letters.flatMap((a) => [a, ...letters.map((b) => a + b)]);
    const typed = short.flatMap((w) => [w, `${w} ${w}`, `${w} ${w} ${w}`, `${w} بن ${w}`]);
    expect(typed.filter((text) => !soundTerms(text).length)).toEqual([]);
    // Typed twice is one condition.
    expect(soundTerms('نو نو')).toEqual(soundTerms('نو'));
    expect(soundTerms('محمد محمد')).toEqual(soundTerms('محمد'));
  });

  it('looks wider when asked: every way a word can be read', () => {
    expect(soundsLike('إلياس', 'Ali')).toBe(false);
    expect(soundsLike('إلياس', 'Ali', { wide: true })).toBe(true);
    // "sami" is سامي until the next letter, and "abdu" عبده
    expect(soundsLike('سمير', 'sami')).toBe(false);
    expect(soundsLike('سمير', 'sami', { wide: true })).toBe(true);
    expect(soundsLike('عبدالرحمن', 'abdu')).toBe(false);
    expect(soundsLike('عبدالرحمن', 'abdu', { wide: true })).toBe(true);
    // «هلا» is not in the list, and "Hala" is
    expect(soundsLike('هلا', 'Halah')).toBe(false);
    expect(soundsLike('هلا', 'Halah', { wide: true })).toBe(true);
  });

  it('keeps the conditions few', () => {
    const long = Array.from({ length: 40 }, (_, i) => `muthghathdhoug${i}`).join(' ');
    const terms = soundTerms(long);
    expect(terms).toHaveLength(6);
    for (const keys of terms) expect(keys.length).toBeLessThanOrEqual(128);
  });

  it('searches «بن» when it is all there is', () => {
    expect(soundsLike('محمد بن سلمان', 'بن')).toBe(true);
    expect(soundsLike('محمد سلمان', 'بن')).toBe(false);
  });
});
