import { describe, expect, it } from 'vitest';
import { localized, wordsOf } from './words';

describe('a text in both languages', () => {
  it('is none when nothing is written, and keeps English written alone for the API to refuse', () => {
    expect(localized({ ar: '  ', en: '' })).toBeNull();
    expect(localized({ ar: ' تواصل معنا ', en: '' })).toEqual({ ar: 'تواصل معنا', en: null });
    expect(localized({ ar: '', en: 'Contact' })).toEqual({ ar: '', en: 'Contact' });
    expect(wordsOf(null)).toEqual({ ar: '', en: '' });
    expect(wordsOf({ ar: 'المدونة', en: null })).toEqual({ ar: 'المدونة', en: '' });
  });
});
