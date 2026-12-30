import { describe, expect, it } from 'vitest';
import { plural, stringsFor, t } from './i18n';

describe('the site’s words', () => {
  it('has both languages, Arabic right to left', () => {
    expect(stringsFor('ar').dir).toBe('rtl');
    expect(stringsFor('en').dir).toBe('ltr');
    expect(stringsFor('en').nav.blog).toBe('Blog');
  });

  it('fills placeholders, and leaves one not given as it is', () => {
    expect(t('صفحة {{page}} من {{pages}}', { page: 2, pages: 5 })).toBe('صفحة 2 من 5');
    expect(t('© {{year}} {{ name }}', { year: '2026', name: 'رواسي' })).toBe('© 2026 رواسي');
    expect(t('بقلم {{name}}')).toBe('بقلم {{name}}');
  });

  it('picks each Arabic plural form', () => {
    const blog = stringsFor('ar').blog;
    const read = (n: number) => plural('ar', blog, 'minutes', n);
    expect(read(0)).toBe('أقل من دقيقة قراءة');
    expect(read(1)).toBe('دقيقة قراءة');
    expect(read(2)).toBe('دقيقتا قراءة');
    expect(read(3)).toBe('3 دقائق قراءة');
    expect(read(10)).toBe('10 دقائق قراءة');
    expect(read(11)).toBe('11 دقيقة قراءة');
    expect(read(100)).toBe('100 دقيقة قراءة');
  });

  it('picks English forms, with the zero form for none', () => {
    const blog = stringsFor('en').blog;
    expect(plural('en', blog, 'minutes', 0)).toBe('Under a minute read');
    expect(plural('en', blog, 'minutes', 1)).toBe('1 minute read');
    expect(plural('en', blog, 'minutes', 7)).toBe('7 minute read');
  });

  it('says the staff’s words where they wrote theirs', () => {
    const site = {
      words: {
        'blog.readMore': 'أكمل القراءة',
        // It lost the name it is to say, and this one has a place of its own in the admin.
        'blog.by': 'كاتبها',
        'closed.title': 'مغلق',
      },
    };
    const own = stringsFor('ar');
    const said = stringsFor('ar', site);
    expect(said.blog.readMore).toBe('أكمل القراءة');
    expect(said.blog.by).toBe(own.blog.by);
    expect(said.closed.title).toBe(own.closed.title);
    expect(own.blog.readMore).toBe('اقرأ المقالة');
  });
});
