import { describe, expect, it } from 'vitest';
import { ar } from '@starter/strings';
import { en } from '@starter/strings/en';
import i18n, { loadWords } from './index';

type Words = { [key: string]: string | Words };
/** Every word by its path: `nav.home`. */
const flat = (words: Words, at = ''): [string, string][] =>
  Object.entries(words).flatMap(([k, v]) =>
    typeof v === 'string' ? [[at + k, v] as [string, string]] : flat(v, `${at}${k}.`),
  );
const holes = (text: string) => [...text.matchAll(/\{\{\s*(\w+)/g)].map((m) => m[1]!).sort();
/** Where a count is said in words («واحد»), or a name is only needed in one of them. */
const COUNT = /_(zero|one|two|few|many|other)$/;

describe('the words in English', () => {
  const arabic = new Map(flat(ar));
  const english = new Map(flat(en));

  it('are the Arabic ones, no more and no fewer, but for the forms only Arabic counts in', () => {
    const needed = [...arabic.keys()].filter((k) => !/_(zero|two|few|many)$/.test(k));
    expect([...english.keys()].sort()).toEqual(needed.sort());
  });

  it('are filled with the same things', () => {
    const wrong = [...english].filter(
      ([k, v]) => !COUNT.test(k) && String(holes(v)) !== String(holes(arabic.get(k)!)),
    );
    expect(wrong).toEqual([]);
  });

  it('are fetched by whoever chose them', async () => {
    await loadWords('ar');
    expect(i18n.hasResourceBundle('en', 'translation')).toBe(false);
    await loadWords('en');
    expect(i18n.getFixedT('en')('nav.home')).toBe('Home');
    expect(i18n.getFixedT('en')('home.waitingCount', { count: 2 })).toBe(
      '2 things are waiting for you',
    );
  });
});
