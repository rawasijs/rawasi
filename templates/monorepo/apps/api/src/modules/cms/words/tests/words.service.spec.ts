import { describe, expect, it, vi } from 'vitest';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import { readWords } from '../words';
import { CmsWordsService } from '../words.service';

describe('readWords', () => {
  it('keeps words by key, and nothing else that was stored', () => {
    for (const stored of [undefined, null, [], 'x', { ar: 'x', en: [] }])
      expect(readWords(stored)).toEqual({ ar: {}, en: {} });
    expect(
      readWords({
        ar: { 'blog.readMore': 'اقرأها', 'blog.minutes_two': 'دقيقتان', 'a b': 'x', empty: '' },
        en: { 'blog.readMore': 7 },
      }),
    ).toEqual({ ar: { 'blog.readMore': 'اقرأها', 'blog.minutes_two': 'دقيقتان' }, en: {} });
  });
});

describe('CmsWordsService', () => {
  it('changes the words given, in the language given, and puts one back', async () => {
    let stored: unknown = { ar: { 'nav.more': 'أكثر' } };
    const settings = {
      find: vi.fn(() => Promise.resolve({ words: stored })),
      saveWords: vi.fn((words: unknown) => {
        stored = words;
        return Promise.resolve();
      }),
    };
    const service = new CmsWordsService(settings as unknown as ICmsSettingsRepository);
    await service.update({
      words: [
        { key: 'nav.more', en: 'Everything else' },
        { key: 'blog.readMore', ar: 'اقرأها' },
      ],
    });
    expect(await service.list()).toEqual([
      { key: 'blog.readMore', ar: 'اقرأها', en: null },
      { key: 'nav.more', ar: 'أكثر', en: 'Everything else' },
    ]);
    expect(await service.update({ words: [{ key: 'nav.more', ar: null, en: null }] })).toHaveLength(
      1,
    );
    expect(stored).toEqual({ ar: { 'blog.readMore': 'اقرأها' }, en: {} });
  });
});
