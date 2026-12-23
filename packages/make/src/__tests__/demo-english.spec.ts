import { readFileSync } from 'node:fs';
import { englishOf } from '@rawasi/seed';
import { describe, expect, it } from 'vitest';
import { ENGLISH, inPairs, saidInEnglish } from '../demo/english';

/** Each Arabic text the rules write themselves: a word of a list, or the whole value. */
const written = new Set(
  ['nouns', 'rules'].flatMap((file) => {
    const source = readFileSync(new URL(`../demo/${file}.ts`, import.meta.url), 'utf8');
    const values = source.match(/faker\.pick\(\[[^\]]*\]\)|"'[^'\n]*'"/g) ?? [];
    return values
      .flatMap((value) => [...value.matchAll(/'([^']*)'/g)].map(([, text]) => text!))
      .filter((text) => /[ء-ي]/.test(text));
  }),
);
/** As the seed says it, where it says it too. */
function inSeed(arabic: string): string | undefined {
  try {
    return englishOf(arabic);
  } catch {
    return undefined;
  }
}

describe('the English of what the rules write', () => {
  it('is there for every text, and for no other', () => {
    expect(written.size).toBeGreaterThan(130);
    expect([...written].filter((text) => !ENGLISH[text])).toEqual([]);
    expect(Object.keys(ENGLISH).filter((text) => !written.has(text))).toEqual([]);
  });

  it('can stand in a line of code, and is what the seed says', () => {
    for (const [ar, en] of Object.entries(ENGLISH)) {
      expect(en).toMatch(/^[A-Z][A-Za-z0-9 ,–-]+$/);
      expect([ar, inSeed(ar) ?? en]).toEqual([ar, en]);
    }
  });

  it('takes the place of the Arabic, or stands beside it', () => {
    const list = "['وارد', 'صادر']";
    expect(saidInEnglish(`faker.pick(${list})`)).toBe("faker.pick(['Incoming', 'Outgoing'])");
    expect(inPairs(list)).toBe("[['وارد', 'Incoming'], ['صادر', 'Outgoing']] as const");
    expect(saidInEnglish("faker.pick(['وارد', 'مجهول'])")).toBeUndefined();
    expect(saidInEnglish('`مشروع ${faker.brand()}`')).toBeUndefined();
  });
});
