import { describe, expect, it } from 'vitest';
import {
  BLOCK_LIMITS,
  BLOCK_TYPES,
  blocksToHtml,
  blocksToText,
  excerptOf,
  mediaIdsOf,
  outlineOf,
  readingMinutes,
  validateBlocks,
  videoEmbedUrl,
  type Block,
} from '../index';

const IMG = '0b7c1a52-3c8e-4f7e-9d63-1f2a3b4c5d6e';

const body: Block[] = [
  { type: 'heading', level: 2, text: 'من نحن' },
  { type: 'paragraph', text: 'شركة **سعودية** تأسست عام 2010.' },
  { type: 'list', style: 'number', items: ['الأمانة', 'الإتقان'] },
  { type: 'quote', text: 'العمل عبادة', cite: 'مثل' },
  { type: 'image', mediaId: IMG, caption: 'مقرنا' },
  { type: 'video', url: 'https://youtu.be/dQw4w9WgXcQ', caption: 'جولة' },
  { type: 'button', label: 'تواصل معنا', href: '/contact' },
  { type: 'divider' },
  { type: 'faq', items: [{ question: 'أين أنتم؟', answer: 'في *الرياض*.' }] },
  { type: 'heading', level: 3, text: 'من نحن' },
];

describe('validateBlocks', () => {
  it('accepts every block type, trimmed and defaulted, unknown fields dropped', () => {
    const { blocks, errors } = validateBlocks([
      { type: 'heading', text: ' العنوان ', extra: 1 },
      { type: 'paragraph', text: ' نص ' },
      { type: 'list', items: [' أ '] },
      { type: 'quote', text: 'q', cite: '  ' },
      { type: 'image', mediaId: IMG.toUpperCase(), alt: 'بديل' },
      { type: 'video', url: 'https://vimeo.com/76979871' },
      { type: 'button', label: 'اذهب', href: ' https://example.com ' },
      { type: 'divider', text: 'ignored' },
      { type: 'faq', items: [{ question: 's', answer: 'j' }] },
    ]);
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      { type: 'heading', level: 2, text: 'العنوان' },
      { type: 'paragraph', text: 'نص' },
      { type: 'list', style: 'bullet', items: ['أ'] },
      { type: 'quote', text: 'q' },
      { type: 'image', mediaId: IMG, alt: 'بديل' },
      { type: 'video', url: 'https://vimeo.com/76979871' },
      { type: 'button', label: 'اذهب', href: 'https://example.com' },
      { type: 'divider' },
      { type: 'faq', items: [{ question: 's', answer: 'j' }] },
    ]);
    // These nine, and `section` (sections.spec.ts).
    expect(BLOCK_TYPES).toHaveLength(10);
  });

  it('says what is wrong, and where', () => {
    const { errors } = validateBlocks([
      { type: 'heading', level: 1, text: '' },
      { type: 'html', html: '<script>' },
      { type: 'list', style: 'dots', items: ['a', ''] },
      { type: 'image', mediaId: 'not-a-uuid' },
      { type: 'video', url: 'https://example.com/movie.mp4' },
      { type: 'button', label: 'x', href: 'javascript:alert(1)' },
      { type: 'faq', items: [] },
      { type: 'paragraph', text: 'x'.repeat(BLOCK_LIMITS.text + 1) },
      { type: 'quote', text: 5 },
      'paragraph',
    ]);
    expect(errors).toEqual([
      { path: '0.level', code: 'BLOCK_LEVEL_INVALID' },
      { path: '0.text', code: 'BLOCK_TEXT_REQUIRED' },
      { path: '1', code: 'BLOCK_TYPE_UNKNOWN' },
      { path: '2.style', code: 'BLOCK_STYLE_INVALID' },
      { path: '2.items.1', code: 'BLOCK_TEXT_REQUIRED' },
      { path: '3.mediaId', code: 'BLOCK_MEDIA_INVALID' },
      { path: '4.url', code: 'BLOCK_VIDEO_INVALID' },
      { path: '5.href', code: 'BLOCK_LINK_INVALID' },
      { path: '6.items', code: 'BLOCK_ITEMS_REQUIRED' },
      { path: '7.text', code: 'BLOCK_TEXT_TOO_LONG' },
      { path: '8.text', code: 'BLOCK_TEXT_REQUIRED' },
      { path: '9', code: 'BLOCK_TYPE_UNKNOWN' },
    ]);
  });

  it('refuses what is not a list, and too much', () => {
    expect(validateBlocks({}).errors).toEqual([{ path: '', code: 'BLOCKS_INVALID' }]);
    const many = Array.from({ length: BLOCK_LIMITS.blocks + 1 }, () => ({ type: 'divider' }));
    const out = validateBlocks(many);
    expect(out.errors).toEqual([{ path: '', code: 'BLOCKS_TOO_MANY' }]);
    expect(out.blocks).toHaveLength(BLOCK_LIMITS.blocks);
    const items = Array.from({ length: BLOCK_LIMITS.items + 1 }, () => 'x');
    expect(validateBlocks([{ type: 'list', items }]).errors).toEqual([
      { path: '0.items', code: 'BLOCK_ITEMS_TOO_MANY' },
    ]);
  });
});

describe('videoEmbedUrl', () => {
  it('embeds YouTube (without cookies) and Vimeo only', () => {
    const yt = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
    expect(videoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1')).toBe(yt);
    expect(videoEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(yt);
    expect(videoEmbedUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe(yt);
    expect(videoEmbedUrl('https://vimeo.com/76979871')).toBe(
      'https://player.vimeo.com/video/76979871',
    );
    expect(videoEmbedUrl('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(videoEmbedUrl('https://youtube.com/watch?v=<script>')).toBeNull();
    expect(videoEmbedUrl('javascript:alert(1)')).toBeNull();
    expect(videoEmbedUrl('not a url')).toBeNull();
  });
});

describe('reading a body', () => {
  it('lists the media it shows, once each', () => {
    expect(mediaIdsOf([...body, { type: 'image', mediaId: IMG }])).toEqual([IMG]);
  });

  it('gives its words, markers removed', () => {
    const text = blocksToText(body);
    expect(text).toContain('شركة سعودية تأسست عام 2010.');
    expect(text).toContain('أين أنتم؟\nفي الرياض.');
    expect(text).not.toContain('**');
  });

  it('summarizes from its paragraphs', () => {
    expect(excerptOf(body, 30)).toBe('شركة سعودية تأسست عام 2010…');
    expect(excerptOf([{ type: 'heading', level: 2, text: 'عنوان فقط' }])).toBe('');
  });

  it('counts minutes to read', () => {
    expect(readingMinutes([])).toBe(0);
    expect(readingMinutes(body)).toBe(1);
    expect(readingMinutes([{ type: 'paragraph', text: 'كلمة '.repeat(1000) }])).toBe(5);
  });

  it('gives each heading an anchor, repeats numbered', () => {
    expect(outlineOf(body)).toEqual([
      { level: 2, text: 'من نحن', id: 'من-نحن' },
      { level: 3, text: 'من نحن', id: 'من-نحن-2' },
    ]);
    expect(outlineOf([{ type: 'heading', level: 2, text: '؟؟' }])[0]!.id).toBe('section');
  });
});

describe('blocksToHtml', () => {
  it('writes escaped HTML, images from the library', () => {
    const html = blocksToHtml(
      [
        ...body,
        { type: 'paragraph', text: '<img src=x onerror=alert(1)>' },
        { type: 'image', mediaId: 'f0000000-0000-4000-8000-000000000000' },
      ],
      {
        media: (id) =>
          id === IMG
            ? { url: 'https://cdn.example.com/a.jpg?x=1&y=2', alt: 'مبنى', width: 800, height: 600 }
            : null,
      },
    );
    expect(html).toContain('<h2 id="من-نحن">من نحن</h2>');
    expect(html).toContain('<p>شركة <strong>سعودية</strong> تأسست عام 2010.</p>');
    expect(html).toContain('<ol><li>الأمانة</li><li>الإتقان</li></ol>');
    expect(html).toContain('<blockquote><p>العمل عبادة</p><cite>مثل</cite></blockquote>');
    expect(html).toContain(
      '<figure><img src="https://cdn.example.com/a.jpg?x=1&amp;y=2" alt="مبنى" width="800" height="600"><figcaption>مقرنا</figcaption></figure>',
    );
    expect(html).toContain(
      '<a href="https://youtu.be/dQw4w9WgXcQ" rel="noopener noreferrer">جولة</a>',
    );
    expect(html).toContain('<p><a href="/contact">تواصل معنا</a></p>');
    expect(html).toContain('<hr>');
    expect(html).toContain('<h3>أين أنتم؟</h3><p>في <em>الرياض</em>.</p>');
    expect(html).toContain('<h3 id="من-نحن-2">من نحن</h3>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('f0000000');
  });

  it('leaves images out without a library', () => {
    expect(blocksToHtml([{ type: 'image', mediaId: IMG }])).toBe('');
  });
});
