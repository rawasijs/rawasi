import { describe, expect, it } from 'vitest';
import {
  firstName,
  nameInitials,
  shortName,
  splitName,
  suggestArabicName,
  suggestEnglishName,
} from '../names';
import { nameEntries } from '../name-list';

describe('splitName', () => {
  it('keeps a name of two words as one', () => {
    for (const [name, parts] of [
      ['عبد الله بن محمد آل سعود', ['عبد الله', 'بن محمد', 'آل سعود']],
      ['أبو بكر سعد الله', ['أبو بكر', 'سعد الله']],
      ['نور الدين زين العابدين', ['نور الدين', 'زين العابدين']],
      ['محمد عبدالرحمن العتيبي', ['محمد', 'عبدالرحمن', 'العتيبي']],
      ['Abdul Rahman Nour El-Din', ['Abdul Rahman', 'Nour El-Din']],
      ['Abd Al Rahman Nour El Din', ['Abd Al Rahman', 'Nour El Din']],
      ['Mohammed bin Salman Al Saud', ['Mohammed', 'bin Salman', 'Al Saud']],
      ['Abdur Rahman As Sudais', ['Abdur Rahman', 'As Sudais']],
      ['Shams ud Din Khan', ['Shams ud Din', 'Khan']],
      ['John Smith', ['John', 'Smith']],
    ] as const)
      expect(splitName(name)).toEqual(parts);
  });

  it('leaves a title out, and a space or a comma too many', () => {
    expect(splitName('د. محمد العتيبي')).toEqual(['محمد', 'العتيبي']);
    for (const title of ['م/ ', 'د.', 'د ', 'أ.د. ', 'أ.د/', 'الدكتور ', 'الشيخ ', 'د. الشيخ/ '])
      expect(splitName(`${title}خالد سعد`), title).toEqual(['خالد', 'سعد']);
    for (const title of ['Dr.', 'Eng. ', 'Mr ', 'Prof. Dr. ', 'Sheikh '])
      expect(splitName(`${title}Khaled Saad`), title).toEqual(['Khaled', 'Saad']);
    expect(splitName('السيد البدوي')).toEqual(['السيد', 'البدوي']);
    expect(splitName('Dr. Ahmed  Ali')).toEqual(['Ahmed', 'Ali']);
    expect(splitName('J. Smith')).toEqual(['J.', 'Smith']);
    expect(splitName('  محمد   عبد   الله، ')).toEqual(['محمد', 'عبد الله']);
    expect(splitName(' ')).toEqual([]);
  });

  it('takes a word that waits for another as it is, at the end', () => {
    expect(splitName('محمد عبد')).toEqual(['محمد', 'عبد']);
    expect(splitName('الله')).toEqual(['الله']);
  });
});

describe('firstName, shortName', () => {
  it('give what a person is called by', () => {
    expect(firstName('عبد الله محمد العتيبي')).toBe('عبد الله');
    expect(firstName('Dr. Abdul Rahman Ali')).toBe('Abdul Rahman');
    expect(firstName('')).toBe('');
    expect(shortName('محمد بن سلمان بن عبدالعزيز آل سعود')).toBe('محمد آل سعود');
    expect(shortName('عبد الرحمن سعد الدوسري')).toBe('عبد الرحمن الدوسري');
    expect(shortName('محمد بن سلمان')).toBe('محمد بن سلمان');
    expect(shortName('محمد')).toBe('محمد');
  });
});

describe('nameInitials', () => {
  it('takes the first name and the last, without what comes before them', () => {
    for (const [name, initials] of [
      ['عبد الله محمد العتيبي', 'ع ع'],
      ['محمد بن سلمان آل سعود', 'م س'],
      ['مُحمّد السالم', 'م س'],
      ['الهام أحمد', 'ا أ'],
      ['أحمد', 'أ'],
      ['Abdullah Al-Otaibi', 'AO'],
      ['mohammed bin salman', 'MS'],
      ['Élodie Ångström', 'ÉÅ'],
    ])
      expect(nameInitials(name!), name).toBe(initials);
  });

  it('never cuts a character in half, and is empty without a letter', () => {
    expect(nameInitials('😀 علي')).toBe('ع');
    expect(nameInitials('😀')).toBe('');
    expect(nameInitials('')).toBe('');
  });
});

describe('suggestEnglishName', () => {
  it('writes the names it knows, with their particles', () => {
    for (const [name, english] of [
      ['عبد الله محمد العتيبي', 'Abdullah Mohammed Alotaibi'],
      ['محمد بن سلمان آل سعود', 'Mohammed bin Salman Al Saud'],
      ['فاطمه علي الناصر', 'Fatimah Ali Alnasser'],
      ['أبو بكر عتيبي', 'Abu Bakr Otaibi'],
      ['ابوبكر', 'Abu Bakr'],
      ['ابراهيم اسماعيل', 'Ibrahim Ismail'],
      ['شيما الحمد', 'Shaima Alhamad'],
      ['عمر العمر', 'Omar Alomar'],
      ['أحساء', 'Ahsa'],
    ])
      expect(suggestEnglishName(name!), name).toBe(english);
  });

  it('does not guess one it does not know', () => {
    expect(suggestEnglishName('محمد الزغيبي')).toBeNull();
    expect(suggestEnglishName('بن الزغيبي')).toBeNull();
    expect(suggestEnglishName('Mohammed')).toBeNull();
    expect(suggestEnglishName('')).toBeNull();
  });
});

describe('suggestEnglishName and suggestArabicName', () => {
  it('give nothing for a text that is no name, however long', () => {
    for (const word of ['ال ', 'بن ', 'محمد ', 'bin ', 'Mohammed ', 'constructor '])
      for (const suggest of [suggestEnglishName, suggestArabicName])
        expect(suggest(word.repeat(50_000)), word).toBeNull();
  });
});

describe('suggestArabicName', () => {
  it('writes the names it knows, whatever their spelling', () => {
    for (const [name, arabic] of [
      ['Mohammed Al-Otaibi', 'محمد العتيبي'],
      ['MOHAMMAD BIN SALMAN AL SAUD', 'محمد بن سلمان آل سعود'],
      ['Fatima Ali Alnasser', 'فاطمة علي الناصر'],
      ['Abdul Rahman Otaibi', 'عبدالرحمن عتيبي'],
      ['Abu Bakr Omar Alomar', 'أبو بكر عمر العمر'],
      ['Nour El Din', 'نور الدين'],
      ['Khaled', 'خالد'],
      ['Zakariya', 'زكريا'],
      ['Ali Elias', 'علي إلياس'],
    ])
      expect(suggestArabicName(name!), name).toBe(arabic);
  });

  it('does not guess one it does not know, or one that could be two', () => {
    expect(suggestArabicName('John Smith')).toBeNull();
    expect(suggestArabicName('bin Smith')).toBeNull();
    expect(suggestArabicName('محمد')).toBeNull();
    expect(suggestArabicName('')).toBeNull();
  });
});

it('every name of the list goes to English and back', () => {
  for (const { arabic, english } of nameEntries()) {
    expect(suggestEnglishName(arabic)).toBe(english[0]);
    // "Alaa" is علاء and آلاء: the one listed first is suggested
    const back = suggestArabicName(english[0]);
    const alike = nameEntries().filter((e) =>
      e.english.some(
        (s) =>
          s.replace(/[^A-Za-z]/g, '').toLowerCase() ===
          english[0].replace(/[^A-Za-z]/g, '').toLowerCase(),
      ),
    );
    expect(
      alike.map((e) => e.arabic),
      english[0],
    ).toContain(back);
  }
});
