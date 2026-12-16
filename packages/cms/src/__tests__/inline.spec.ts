import { describe, expect, it } from 'vitest';
import { inlineToHtml, inlineToText, isExternalHref, parseInline, safeHref } from '../index';

describe('inline formatting', () => {
  it('reads bold, italic, links and line breaks', () => {
    expect(parseInline('مرحبا **بكم** في *موقعنا*\n[تواصل](/contact)')).toEqual([
      { type: 'text', text: 'مرحبا ' },
      { type: 'bold', children: [{ type: 'text', text: 'بكم' }] },
      { type: 'text', text: ' في ' },
      { type: 'italic', children: [{ type: 'text', text: 'موقعنا' }] },
      { type: 'break' },
      { type: 'link', href: '/contact', children: [{ type: 'text', text: 'تواصل' }] },
    ]);
  });

  it('nests formatting', () => {
    expect(parseInline('*a **b** c*')).toEqual([
      {
        type: 'italic',
        children: [
          { type: 'text', text: 'a ' },
          { type: 'bold', children: [{ type: 'text', text: 'b' }] },
          { type: 'text', text: ' c' },
        ],
      },
    ]);
    expect(parseInline('**[x](https://example.com)**')).toEqual([
      {
        type: 'bold',
        children: [
          { type: 'link', href: 'https://example.com', children: [{ type: 'text', text: 'x' }] },
        ],
      },
    ]);
  });

  it('leaves unclosed markers, spaced stars and escapes as text', () => {
    expect(inlineToText('5 * 3 * 2')).toBe('5 * 3 * 2');
    expect(inlineToText('**لم يغلق')).toBe('**لم يغلق');
    expect(inlineToText('\\*نجمة\\* و\\[قوس]')).toBe('*نجمة* و[قوس]');
    expect(inlineToText('[بلا رابط]')).toBe('[بلا رابط]');
  });

  it('never links to a script', () => {
    expect(inlineToHtml('[x](javascript:alert(1))')).toBe('[x](javascript:alert(1))');
    expect(inlineToHtml('[x](data:text/html,hi)')).toBe('[x](data:text/html,hi)');
  });

  it('writes escaped HTML, outside links marked', () => {
    expect(inlineToHtml('<b>**نعم**</b> [هنا](https://example.com/?a=1&b=2)\n[داخل](/about)')).toBe(
      '&lt;b&gt;<strong>نعم</strong>&lt;/b&gt; <a href="https://example.com/?a=1&amp;b=2" rel="noopener noreferrer">هنا</a><br><a href="/about">داخل</a>',
    );
  });

  it('accepts only safe link targets', () => {
    expect(safeHref(' https://example.com/x ')).toBe('https://example.com/x');
    expect(safeHref('http://example.com')).toBe('http://example.com');
    expect(safeHref('/about')).toBe('/about');
    expect(safeHref('#faq')).toBe('#faq');
    expect(safeHref('mailto:info@example.com')).toBe('mailto:info@example.com');
    expect(safeHref('tel:+966551234567')).toBe('tel:+966551234567');
    for (const bad of [
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,x',
      'vbscript:x',
      'https://',
      'about',
      '#',
      'mailto:',
      'https://a b',
      '',
    ])
      expect(safeHref(bad)).toBeNull();
  });

  it('tells links that leave the site', () => {
    expect(isExternalHref('https://example.com')).toBe(true);
    expect(isExternalHref('/about')).toBe(false);
    expect(isExternalHref('mailto:a@b.c')).toBe(false);
  });

  it('stays quick on hostile input', () => {
    const started = performance.now();
    inlineToText('['.repeat(20_000));
    inlineToText('[a]('.repeat(5_000));
    inlineToText('*'.repeat(20_000));
    inlineToText('[['.repeat(5_000) + 'x' + '](/a)'.repeat(5_000));
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});
