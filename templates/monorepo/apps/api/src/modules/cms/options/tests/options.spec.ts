import { describe, expect, it, vi } from 'vitest';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import { DEFAULT_OPTIONS, pageIsOpen, readOptions } from '../options';
import { CmsOptionsService } from '../options.service';

describe('readOptions', () => {
  it('is the site’s usual before anything is saved, or when what is saved is not options', () => {
    for (const stored of [undefined, null, {}, [], 'x', { pages: 'x', buttons: 1, closed: [] }])
      expect(readOptions(stored as never)).toEqual(DEFAULT_OPTIONS);
  });

  it('keeps what was saved, gives a page added since its usual, and drops one the site lost', () => {
    const options = readOptions({
      pages: [
        { key: 'contact', enabled: false, title: { ar: 'راسلنا' }, intro: { ar: '' } },
        { key: 'gone', enabled: false },
      ],
      closed: { enabled: true, title: { ar: 'نعود قريبًا', en: '' } },
    });
    expect(options.pages.map((p) => [p.key, p.enabled])).toEqual([
      ['blog', true],
      ['contact', false],
      ['search', true],
    ]);
    expect(options.pages[1]).toMatchObject({ title: { ar: 'راسلنا', en: null }, intro: null });
    expect(options.closed).toEqual({
      ...{ enabled: true, text: null },
      title: { ar: 'نعود قريبًا', en: null },
    });
    expect(options.buttons.whatsapp.enabled).toBe(true);
    expect(pageIsOpen(options, 'contact')).toBe(false);
    expect(pageIsOpen(options, 'blog')).toBe(true);
  });
});

describe('CmsOptionsService', () => {
  it('stores the options as they read, each page once', async () => {
    let stored: unknown = {};
    const content = { listed: vi.fn().mockResolvedValue(['f1']) };
    const settings = {
      find: vi.fn(() => Promise.resolve({ options: stored })),
      saveOptions: vi.fn((options: unknown) => {
        stored = options;
        return Promise.resolve();
      }),
    };
    const service = new CmsOptionsService(settings as unknown as ICmsSettingsRepository, content);
    const saved = await service.update({
      ...DEFAULT_OPTIONS,
      pages: [
        { key: 'search', enabled: true, title: null, intro: null },
        { key: 'search', enabled: false, title: null, intro: null },
      ],
    });
    expect((stored as typeof saved).pages).toHaveLength(3);
    expect(pageIsOpen(saved, 'search')).toBe(false);
    expect(await service.get()).toEqual(saved);

    // The contact page's form: one that is there, kept by whoever does not say it.
    const shown = await service.update({ ...saved, contact: { formId: 'f1' } });
    expect(shown.contact).toEqual({ formId: 'f1' });
    const { contact: _, ...rest } = saved;
    expect((await service.update(rest as typeof saved)).contact).toEqual({ formId: 'f1' });
    content.listed.mockResolvedValue([]);
    await expect(service.update({ ...saved, contact: { formId: 'f2' } })).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND', field: 'contact.formId' })],
    });
  });
});
