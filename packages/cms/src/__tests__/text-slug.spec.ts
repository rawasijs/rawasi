import { describe, expect, it } from 'vitest';
import {
  collapseWhitespace,
  escapeHtml,
  isSlug,
  nextFreeSlug,
  SLUG_MAX_LENGTH,
  slugify,
  truncateText,
} from '../index';

describe('text', () => {
  it('escapes HTML, quotes included', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;',
    );
  });

  it('collapses whitespace', () => {
    expect(collapseWhitespace('  مرحبا \n\n  بكم\t')).toBe('مرحبا بكم');
  });

  it('cuts at a word, without trailing punctuation, and keeps text that fits', () => {
    expect(truncateText('قصير', 10)).toBe('قصير');
    expect(truncateText('نقدم خدمات الاستشارات المالية، والمحاسبة للشركات', 30)).toBe(
      'نقدم خدمات الاستشارات المالية…',
    );
    expect(truncateText('a'.repeat(50), 10)).toBe(`${'a'.repeat(9)}…`);
    expect(truncateText('one two three', 13)).toBe('one two three');
  });
});

describe('slugs', () => {
  it('keeps Arabic letters, drops tashkeel, tatweel and punctuation', () => {
    expect(slugify('من نحن')).toBe('من-نحن');
    expect(slugify('الأسئلةُ الشائعـــة؟')).toBe('الأسئلة-الشائعة');
    expect(slugify('About Us!')).toBe('about-us');
    expect(slugify('  رؤية ٢٠٣٠ — Vision 2030  ')).toBe('رؤية-2030-vision-2030');
    expect(slugify('؟!…')).toBe('');
  });

  it('cuts a long title at a hyphen', () => {
    const slug = slugify('كلمة '.repeat(40), 30);
    expect(slug.length).toBeLessThanOrEqual(30);
    expect(slug).not.toMatch(/-$/);
    expect(slugify('a'.repeat(100)).length).toBe(SLUG_MAX_LENGTH);
  });

  it('knows a slug when it sees one', () => {
    expect(isSlug('من-نحن')).toBe(true);
    expect(isSlug('hello-2026')).toBe(true);
    expect(isSlug('Hello')).toBe(false);
    expect(isSlug('a--b')).toBe(false);
    expect(isSlug('-a')).toBe(false);
    expect(isSlug('a/b')).toBe(false);
    expect(isSlug('مَرحبا')).toBe(false);
    expect(isSlug('')).toBe(false);
    expect(isSlug(3)).toBe(false);
    expect(isSlug('a'.repeat(SLUG_MAX_LENGTH + 1))).toBe(false);
  });

  it('numbers a taken slug, within the length', () => {
    expect(nextFreeSlug('news', [])).toBe('news');
    expect(nextFreeSlug('news', ['news', 'news-2'])).toBe('news-3');
    const long = 'a'.repeat(SLUG_MAX_LENGTH);
    expect(nextFreeSlug(long, [long])).toBe(`${'a'.repeat(SLUG_MAX_LENGTH - 2)}-2`);
  });
});
