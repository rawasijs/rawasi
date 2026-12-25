import { describe, expect, it } from 'vitest';
import {
  cleanText,
  latinNumeric,
  mysqlSearchKey,
  normalizeArabic,
  SEARCH_KEY_SQL,
  searchKey,
  stripDiacritics,
} from '../arabic';
import { normalizeDigits, toArabicIndicDigits } from '../digits';
import {
  formatSaudiMobile,
  mobileSearchDigits,
  normalizePhone,
  normalizeSaudiMobile,
  whatsappNumber,
} from '../phone';

describe('digits', () => {
  it('turns Arabic-Indic and Persian digits into Latin', () => {
    expect(normalizeDigits('٠١٢٣ ۴۵۶')).toBe('0123 456');
  });
  it('writes a display number in Arabic-Indic digits with Arabic separators', () => {
    expect(toArabicIndicDigits('2,370.00 ر.س')).toBe('٢٬٣٧٠٫٠٠ ر.س');
  });
});

describe('normalizeArabic', () => {
  it('makes spelling variants meet', () => {
    expect(normalizeArabic('سيّارة الإسعاف')).toBe(normalizeArabic('سياره اسعاف'));
  });
  it('unifies alef, ya and hamza forms', () => {
    expect(normalizeArabic('أإآ مستشفى مؤسسة رئيس', { dropArticle: false })).toBe(
      'ااا مستشفي موسسه رييس',
    );
  });
  it('turns punctuation into spaces and lower-cases Latin', () => {
    expect(normalizeArabic('فلتر-زيت, Camry!')).toBe('فلتر زيت camry');
  });
  it('removes tashkeel and tatweel', () => {
    expect(stripDiacritics('فِلْتَـــر')).toBe('فلتر');
  });
});

describe('searchKey', () => {
  it('finds a name however it was spelled', () => {
    const stored = searchKey('أحمد العُتَيْبي');
    for (const typed of ['احمد', 'العتيبي', 'عتيبي', 'أحمد ال', 'احمد  العتيبى'])
      expect(stored).toContain(searchKey(typed));
  });
  it('keeps the article, so a prefix typed with it still matches', () => {
    expect(searchKey('السيّارة')).toBe('السياره');
    expect(searchKey('السيارة الجديدة')).toContain(searchKey('السيا'));
  });
  it('drops the invisible marks pasted from chats, without splitting the word', () => {
    expect(searchKey('مح\u200cمد\u200f')).toBe('محمد');
    expect(searchKey('\ufeff\u202bسارة\u202c')).toBe('ساره');
  });
  it('reads presentation forms and Persian letters as plain Arabic', () => {
    expect(searchKey('\ufefb\ufe8e')).toBe('لاا');
    expect(searchKey('کریم')).toBe('كريم');
  });
  it('turns Arabic digits Latin, and punctuation into spaces', () => {
    expect(searchKey('فاتورة رقم ٢٠٢٦/١٢، «عاجل»!')).toBe('فاتوره رقم 2026 12 عاجل');
  });
  it('lower-cases Latin letters, accented ones too', () => {
    expect(searchKey('ÉCOLE Camry')).toBe('école camry');
  });
});

describe('SEARCH_KEY_SQL', () => {
  it('defines rawasi_search_key from the same sets, every character escaped', () => {
    expect(SEARCH_KEY_SQL).toMatch(/^CREATE OR REPLACE FUNCTION rawasi_search_key\(input text\)/);
    expect(SEARCH_KEY_SQL).toContain('IMMUTABLE');
    expect(SEARCH_KEY_SQL).toContain('\\u200f');
    expect(SEARCH_KEY_SQL).toContain("'أإآٱةىؤئیک");
  });
});

describe('mysqlSearchKey', () => {
  const sql = mysqlSearchKey("CONCAT(`name`, ' ', `email`)");

  it('is one expression around what it is given, with nothing of its own to create', () => {
    expect(sql).toContain("CONCAT(`name`, ' ', `email`)");
    expect(sql).toMatch(/^TRIM\(REGEXP_REPLACE\(/);
    expect(sql).not.toContain('rawasi_search_key');
    expect(sql).not.toContain('?'); // a placeholder in a prepared statement
    expect(sql.split('(').length).toBe(sql.split(')').length);
  });
  it('maps the same letters, one REPLACE each, and leaves capitals to LOWER', () => {
    expect(sql).toContain(", 'أ', 'ا')");
    expect(sql).toContain(", 'ة', 'ه')");
    expect(sql).toContain(", '٣', '3')");
    expect(sql).not.toContain("'A'");
    expect(sql).toContain('LOWER(');
  });
  it('escapes every character of its sets for a SQL string', () => {
    expect(sql).toContain('\\\\x{200b}-\\\\x{200f}');
    expect(sql).toContain('\\\\x{0640}');
  });
});

describe('cleanText', () => {
  it('removes direction marks and zero-width spaces, and trims', () => {
    expect(cleanText(' أحمد\u200f ')).toBe('أحمد');
    expect(cleanText('\ufeffسارة\u200b')).toBe('سارة');
  });
  it('removes the character no database keeps in a text (U+0000), and no other control', () => {
    expect(cleanText('أح\u0000مد')).toBe('أحمد');
    // What parts a GS1 barcode's fields (a medicine's batch and number).
    expect(cleanText('10ABC\u001d21XYZ')).toBe('10ABC\u001d21XYZ');
  });
  it('removes half an emoji, left where a text was cut in the middle of one', () => {
    expect(cleanText('أهلًا \ud83d')).toBe('أهلًا');
    expect(cleanText('\ude00أهلًا 😀')).toBe('أهلًا 😀');
  });
  it('keeps the joiners emoji and some scripts need, and line breaks', () => {
    expect(cleanText('👨\u200d👩\u200d👧')).toBe('👨\u200d👩\u200d👧');
    expect(cleanText('سطر\nسطر')).toBe('سطر\nسطر');
  });
  it('composes letters (NFC)', () => {
    expect(cleanText('e\u0301')).toBe('é');
  });
  it('makes plain letters of the shapes a PDF is copied with, not of signs written as one', () => {
    expect(cleanText('\ufe83\ufea3\ufee4\ufeaa')).toBe('أحمد');
    expect(cleanText('\ufefb\ufe8e')).toBe('لاا');
    expect(cleanText('محمد \ufdfa')).toBe('محمد \ufdfa');
  });
});

describe('latinNumeric', () => {
  it('turns Arabic digits and marks Latin in a value made of them', () => {
    expect(latinNumeric('١٢٬٥٠٠٫٧٥')).toBe('12,500.75');
    expect(latinNumeric('٠٥٥١٢٣٤٥٦٧')).toBe('0551234567');
    expect(latinNumeric('٢٠٢٦-١٢-١٩')).toBe('2026-12-19');
    expect(latinNumeric('+٩٦٦ ٥٥ ١٢٣')).toBe('+966 55 123');
  });
  it('leaves text with letters, and text without digits, as it is', () => {
    expect(latinNumeric('عمارة ٣')).toBe('عمارة ٣');
    expect(latinNumeric('-')).toBe('-');
    expect(latinNumeric('')).toBe('');
  });
});

describe('Saudi mobile numbers', () => {
  it.each([
    '0551234567',
    '551234567',
    '966551234567',
    '+966 55 123 4567',
    '00966551234567',
    '٠٥٥١٢٣٤٥٦٧',
    '+966 0551234567',
  ])('normalizes %s to E.164', (input) => {
    expect(normalizeSaudiMobile(input)).toBe('+966551234567');
  });
  it.each(['0112345678', '05512345', '+971551234567', 'abc', ''])('refuses %s', (input) => {
    expect(normalizeSaudiMobile(input)).toBeNull();
  });
  it('formats for local reading', () => {
    expect(formatSaudiMobile('+966551234567')).toBe('055 123 4567');
  });
  it.each([
    ['0551234567', '+966551234567'],
    ['+966 11 234 5678', '+966112345678'],
    ['+971 50 123 4567', '+971501234567'],
    ['00965 9876 5432', '+96598765432'],
    ['+٩٧٣ ٣٦٠٠ ١٢٣٤', '+97336001234'],
    ['+1 (415) 555-0132', '+14155550132'],
  ])('reads %s, whatever its country, as %s', (typed, phone) => {
    expect(normalizePhone(typed)).toBe(phone);
  });
  it.each([
    '0501234', // too short
    '0112345678', // a landline without its country
    '050 123 4567 89',
    '98765432', // another country's, which one is not said
    '+96655123456', // a digit short of a Saudi number
    '+0112345678',
    '+971 50 123 4567 8901',
    'call me',
    '',
    null,
  ])('refuses %s: no one could be reached on it', (typed) => {
    expect(normalizePhone(typed)).toBeNull();
  });
  it('gives the wa.me number without the plus, of any country written with its code', () => {
    expect(whatsappNumber('0551234567')).toBe('966551234567');
    expect(whatsappNumber('+971 50 123 4567')).toBe('971501234567');
    // A Saudi landline is not on WhatsApp, and a local number does not say whose it is.
    expect(whatsappNumber('+966112345678')).toBeNull();
    expect(whatsappNumber('0501')).toBeNull();
  });
  it.each([
    ['0551', '551'],
    ['055 123', '55123'],
    ['+966 55 12', '5512'],
    ['00966551234567', '551234567'],
    ['٠٥٥١', '551'],
    ['4567', '4567'],
  ])('searches %s by the digits %s', (input, digits) => {
    expect(mobileSearchDigits(input)).toBe(digits);
  });
  it.each(['Sara', '055a', '05', '+966', '', null])('does not search %j as a number', (input) => {
    expect(mobileSearchDigits(input)).toBeNull();
  });
});
