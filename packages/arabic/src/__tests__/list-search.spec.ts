import { describe, expect, it } from 'vitest';
import { highlight, listSearch } from '../list-search';

const people = [
  { name: 'خالد العتيبي', phone: '+966501234567' },
  { name: 'Khalid Omar', phone: '+966502222222' },
  { name: 'محمد بن سلمان العتيبي', phone: '+966503333333' },
  { name: 'أحمد العُتَيْبي', phone: null },
  { name: 'محمد علي', phone: undefined },
  { name: 'Mohammed Elias', phone: '+966504444444' },
  { name: 'عبد الرحمن الفيصل', phone: '' },
];
const names = (found: { name: string }[]) => found.map((p) => p.name);

describe('listSearch', () => {
  const find = listSearch(people, (p) => [p.name, p.phone]);

  it('finds a name in both languages, the one spelled so first', () => {
    expect(names(find('khalid'))).toEqual(['Khalid Omar', 'خالد العتيبي']);
    expect(names(find('خالد'))).toEqual(['خالد العتيبي', 'Khalid Omar']);
    expect(names(find('mohamed'))).toEqual(['محمد بن سلمان العتيبي', 'محمد علي', 'Mohammed Elias']);
    expect(names(find('abdul rahman'))).toEqual(['عبد الرحمن الفيصل']);
  });

  it('finds whatever the hamza, the tashkeel or the digits', () => {
    expect(names(find('احمد العتيبى'))).toEqual(['أحمد العُتَيْبي']);
    expect(names(find('٠٥٠٢٢'))).toEqual([]);
    expect(names(find('٥٠٢٢٢'))).toEqual(['Khalid Omar']);
  });

  it('puts the text itself first, then what starts with it, then a word that does', () => {
    const words = ['سعد الدين', 'عبد السعد', 'أبو سعد', 'سعد', 'مسعد'];
    expect(listSearch(words, (w) => w)('سعد')).toEqual([
      'سعد',
      'سعد الدين',
      'أبو سعد',
      'عبد السعد',
      'مسعد',
    ]);
  });

  it('finds words typed in another order', () => {
    expect(names(find('العتيبي محمد'))).toEqual(['محمد بن سلمان العتيبي']);
    expect(names(find('otaibi mohammed'))).toEqual(['محمد بن سلمان العتيبي']);
  });

  it('shows what only might be meant when there is nothing better', () => {
    expect(names(find('Ali'))).toEqual(['محمد علي', 'Khalid Omar']);
    expect(listSearch(['إلياس', 'خالد'], (w) => w)('Ali')).toEqual(['إلياس']);
  });

  it('tries the other keyboard when nothing is found', () => {
    expect(names(find('ohg]'))).toEqual(['خالد العتيبي', 'Khalid Omar']);
    expect(names(find('ناشمهي'))).toEqual(['Khalid Omar', 'خالد العتيبي']);
    // "car" is on the keys of «ؤشق», which is how شكري could begin: not what was meant
    expect(listSearch(['شكري', 'سعد'], (w) => w)('car')).toEqual([]);
  });

  it('gives every item for nothing typed, and none for what is not there', () => {
    expect(find('')).toEqual(people);
    expect(find('  ')).toEqual(people);
    expect(find('-')).toEqual(people);
    expect(find('', 2)).toEqual(people.slice(0, 2));
    expect(find('سيارة')).toEqual([]);
    expect(find('😀')).toEqual([]);
    expect(find('Иван')).toEqual([]);
    expect(listSearch([], () => '')('محمد')).toEqual([]);
  });

  it('keeps to the limit and to the order of the items', () => {
    expect(names(find('العتيبي', 2))).toEqual(['خالد العتيبي', 'محمد بن سلمان العتيبي']);
    expect(people[0]!.name).toBe('خالد العتيبي');
  });

  it('does not find an item with no text by a number', () => {
    const rows = [{ note: '' }, { note: null }, { note: '10' }];
    expect(listSearch(rows, (r) => r.note)('0')).toEqual([{ note: '10' }]);
  });
});

describe('highlight', () => {
  /** The parts as one text, what matched between brackets. */
  const marked = (text: string, search: string) =>
    highlight(text, search)
      .map((part) => (part.match ? `[${part.text}]` : part.text))
      .join('');

  it('marks what was typed, as the text writes it', () => {
    expect(marked('أحمد العُتيبي', 'احمد')).toBe('[أحمد] العُتيبي');
    expect(marked('محمد العُتَيْبي', 'عتيبي')).toBe('محمد ال[عُتَيْبي]');
    expect(marked('سَارَةُ', 'ساره')).toBe('[سَارَةُ]');
    expect(marked('Mohammed Ali', 'ali')).toBe('Mohammed [Ali]');
    expect(marked('هاتف ٠٥٠١٢٣', '0501')).toBe('هاتف [٠٥٠١]٢٣');
    expect(marked('أحمد سعد أحمد', 'احمد')).toBe('[أحمد] سعد [أحمد]');
  });

  it('marks each word when they are not together', () => {
    expect(marked('محمد خالد العتيبي', 'محمد العتيبي')).toBe('[محمد] خالد [العتيبي]');
    expect(marked('العتيبي، محمد', 'محمد العتيبي')).toBe('[العتيبي]، [محمد]');
  });

  it('marks a name found by its sound, whole', () => {
    expect(marked('محمد العتيبي', 'mohamed')).toBe('[محمد] العتيبي');
    expect(marked('عبد الرحمن محمد', 'abdulrahman')).toBe('[عبد الرحمن] محمد');
    expect(marked('Mohammed Al-Otaibi', 'عتيبي')).toBe('Mohammed [Al-Otaibi]');
    // found for want of a better one, or in another text of the row: not what was typed
    expect(marked('إلياس', 'Ali')).toBe('إلياس');
  });

  it('marks what was found by the other keyboard', () => {
    expect(marked('محمد العتيبي', 'lpl]')).toBe('[محمد] العتيبي');
    expect(marked('Khalid Omar', 'ohg]')).toBe('[Khalid] Omar');
    expect(marked('شكري', 'car')).toBe('شكري');
  });

  it('marks nothing when there is nothing to mark, and joins ranges that meet', () => {
    expect(highlight('محمد', '')).toEqual([{ text: 'محمد', match: false }]);
    expect(highlight('محمد', 'سعد')).toEqual([{ text: 'محمد', match: false }]);
    expect(highlight('', 'محمد')).toEqual([]);
    expect(marked('Alaa', 'al la')).toBe('[Ala]a');
  });

  it('gives parts that are the text again', () => {
    const text = 'د. أَحْمَد  «عبد الله» العُتَيْبي 👋🏼 Al-Otaibi, 0501234567';
    for (const search of ['', 'احمد', 'abdullah', 'otaibi', '050', '👋', 'zzz'])
      expect(
        highlight(text, search)
          .map((part) => part.text)
          .join(''),
      ).toBe(text);
  });
});
