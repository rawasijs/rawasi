import { describe, expect, it } from 'vitest';
import { nameEntries } from '../name-list';
import { repairText } from '../repair';
import { LISTED, UNLISTED } from './spellings';

const ALL_BYTES = Uint8Array.from({ length: 256 }, (_, i) => i);
const read = (bytes: Uint8Array, encoding: string) => new TextDecoder(encoding).decode(bytes);
const utf8 = (text: string) => new TextEncoder().encode(text);
const cp1256 = (text: string) => {
  const table = read(ALL_BYTES, 'windows-1256');
  return Uint8Array.from([...text].map((c) => table.indexOf(c)));
};
const latin1 = (bytes: Uint8Array) => String.fromCharCode(...bytes);

/** Each way a text is broken in practice. */
const BREAKS: Record<string, (text: string) => string> = {
  'UTF-8 read as windows-1252': (t) => read(utf8(t), 'windows-1252'),
  'UTF-8 read as ISO-8859-1': (t) => latin1(utf8(t)),
  'UTF-8 read as windows-1256': (t) => read(utf8(t), 'windows-1256'),
  'UTF-8 read as Mac Roman': (t) => read(utf8(t), 'macintosh'),
  'windows-1256 read as windows-1252': (t) => read(cp1256(t), 'windows-1252'),
  'UTF-8 read as windows-1252, twice': (t) =>
    read(utf8(read(utf8(t), 'windows-1252')), 'windows-1252'),
  'UTF-8 read as windows-1256, twice': (t) =>
    read(utf8(read(utf8(t), 'windows-1256')), 'windows-1256'),
  'windows-1256 read as windows-1252, saved, then read so again': (t) =>
    read(utf8(read(cp1256(t), 'windows-1252')), 'windows-1252'),
};

describe('repairText', () => {
  it.each(Object.entries(BREAKS))('brings back %s', (_, broken) => {
    for (const text of [
      'محمد',
      'نون',
      'السلام عليكم ورحمة الله',
      'شركة الراجحي (فرع الرياض) - 123',
      'في البيت؟ نعم، في البيت.',
      'لا إله إلا الله',
      'مُحَمَّدٌ',
      'سطر أول\nسطر ثانٍ',
      'الاسم: محمد، المدينة: الرياض، الرقم: 15',
      'ابتثجحخدذرزسشصضطظعغفقكلمنهويىةءأإآؤئ',
    ])
      expect(repairText(broken(text)), broken(text)).toBe(text);
  });

  it('brings back every name of the list, alone', () => {
    const asUtf8 = BREAKS['UTF-8 read as windows-1252']!;
    const as1256 = BREAKS['windows-1256 read as windows-1252']!;
    for (const { arabic } of nameEntries()) {
      expect(repairText(asUtf8(arabic)), arabic).toBe(arabic);
      // «مي» in windows-1256 is "ãí": two letters are too few to be sure of
      if (arabic.length > 2) expect(repairText(as1256(arabic)), arabic).toBe(arabic);
    }
  });

  it('finds the byte that was dropped on the way: the ف and the ح', () => {
    const asUtf8 = BREAKS['UTF-8 read as windows-1252']!;
    const name = 'أحمد فيصل الفايز';
    for (const broken of [
      asUtf8(name).replaceAll('\u0081', ''),
      asUtf8(name).replaceAll('\u0081', '?'),
      asUtf8(name).replaceAll('\u0081', '\ufffd'),
      asUtf8(name).replaceAll('\u00ad', ''),
      asUtf8(name).replaceAll(/[\u0081\u00ad]/g, ''),
    ])
      expect(repairText(broken), broken).toBe(name);
  });

  it('repairs the broken words among good ones', () => {
    expect(repairText('العميل: Ù…Ø­Ù…Ø¯ - الرياض')).toBe('العميل: محمد - الرياض');
    expect(repairText('Name: ظ…ط­ظ…ط¯, City: الرياض')).toBe('Name: محمد, City: الرياض');
  });

  it('leaves text that is not broken', () => {
    const names = [...LISTED, ...UNLISTED].flatMap((n) => [...n.arabic, ...n.english]);
    for (const text of [
      '',
      'hello',
      'محمد العتيبي',
      'مُحَمَّدٌ رسولُ اللهِ',
      'حفظ؟ شرط، حظ؛ غلط…',
      'ططط',
      'ط، ظ، ع، غ،',
      'پیش‌فرض یک کتاب',
      'café crème à Noël, où ça ?',
      'OÙ OÙ',
      'Müller Straße, Größe',
      'São João, coração',
      'çok güzel öğün, şimdi',
      'Đặng Thị Ánh Nguyệt',
      'Þórður Ægir Óskarsson',
      'ÀÉÎÕÜ',
      'ÉTÉ À LA PLAGE',
      'Ïðèâåò',
      'Ø16 mm × Ø20 mm',
      'Ø 50 / Ø 60',
      '£20 – “ok” … ‘fine’ • 5€',
      'مقاس Ø16',
      'Привет',
      '你好',
      '👋🏼 أهلاً',
      '????',
      ...names,
    ])
      expect(repairText(text), text).toBe(text);
  });
});
