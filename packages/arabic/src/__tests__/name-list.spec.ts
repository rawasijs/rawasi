import { describe, expect, it } from 'vitest';
import { arabicLetters, englishLetters } from '../known-names';
import { nameEntries } from '../name-list';
import { openWord, readWords } from '../sound';

describe('the names list', () => {
  const entries = nameEntries();

  it('has each name once, with an English spelling that starts with a capital', () => {
    const seen = new Set<string>();
    for (const { arabic, english } of entries) {
      expect(seen.has(arabicLetters(arabic)), arabic).toBe(false);
      seen.add(arabicLetters(arabic));
      expect(arabic).toMatch(/^[\u0621-\u064a]+( [\u0621-\u064a]+)?$/);
      for (const spelling of english) expect(spelling, arabic).toMatch(/^[A-Z][A-Za-z' -]+$/);
    }
    expect(entries.length).toBeGreaterThan(800);
  });

  it('reads every spelling as one word (they are read all at once)', () => {
    for (const { arabic, english } of entries)
      for (const spelling of [arabic, ...english])
        expect(readWords(spelling), spelling).toHaveLength(1);
  });

  it('lists only spellings that are read in different ways', () => {
    for (const { arabic, english } of entries) {
      const read = english.map((spelling) => readWords(spelling)[0]);
      expect(new Set(read).size, `${arabic}: ${english.join(', ')}`).toBe(english.length);
      expect(new Set(english.map(englishLetters)).size, arabic).toBe(english.length);
    }
  });

  it('is read by the rules, but for the few names English writes otherwise', () => {
    const otherwise = entries.filter(({ arabic, english }) => {
      const keys = new Set(openWord(readWords(arabic)[0]!));
      return english.some((e) => !openWord(readWords(e)[0]!).some((key) => keys.has(key)));
    });
    expect(otherwise.map((e) => e.arabic).sort()).toEqual(
      ['الأحساء', 'جازان', 'رابعة', 'مشاعل', 'هزاع', 'ينبع'].sort(),
    );
  });
});
