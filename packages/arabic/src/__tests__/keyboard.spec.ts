import { describe, expect, it } from 'vitest';
import { swapKeyboard } from '../keyboard';

describe('swapKeyboard', () => {
  it('reads English letters as the Arabic keys they are on', () => {
    for (const [typed, meant] of [
      ['lpl]', 'محمد'],
      ['hgsghl ugd;l', 'السلام عليكم'],
      ['ufv vfhwm', 'عبر رباصة'],
      ['uf] hggi', 'عبد الله'],
      ['Hpl]', 'أحمد'],
      ['tdwg', 'فيصل'],
      ['b sjdl', 'لا ستيم'],
      ['Yfvhidl', 'إبراهيم'],
      ['N]l', 'آدم'],
      ['Hsf,u', 'أسبوع'],
      ["skm'", 'سنةط'],
      ['.d]', 'زيد'],
      ['/htv', 'ظافر'],
      ['`dhf', 'ذياب'],
    ])
      expect(swapKeyboard(typed!), typed).toBe(meant);
  });

  it('reads Arabic letters as the English keys they are on', () => {
    for (const [typed, meant] of [
      ['اثممخ', 'hello'],
      ['ىخعق', 'nour'],
      ['لاشيثق', 'bader'],
      ['ةخاشةةثي', 'mohammed'],
      ['شيةهى', 'admin'],
    ])
      expect(swapKeyboard(typed!), typed).toBe(meant);
  });

  it('reads capitals typed with Caps Lock as the same keys', () => {
    expect(swapKeyboard('LPL]')).toBe('محمد');
    expect(swapKeyboard('UF] HGGI')).toBe('عبد الله');
  });

  it('leaves digits and spaces, and gives back what it was given', () => {
    expect(swapKeyboard('lpl] 123')).toBe('محمد 123');
    expect(swapKeyboard('محمد ١٢٣')).toBe('lpl] 123');
    expect(swapKeyboard('')).toBe('');
    expect(swapKeyboard('2026')).toBe('2026');
    for (const text of [
      'محمد العتيبي',
      'لأن الآن إلا لآلئ',
      'أَحْمَدُ',
      'ذضصثقفغعهخحجد شسيبلاتنمكط ئءؤرىةوزظ',
    ])
      expect(swapKeyboard(swapKeyboard(text)), text).toBe(text);
  });
});
