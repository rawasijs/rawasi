import { outlineOf } from '@rawasi/cms';
import type { Block, MediaRef } from '@starter/api-types';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Blocks } from './Blocks';

const photo: MediaRef = {
  id: '11111111-1111-4111-8111-111111111111',
  url: 'https://media.example.sa/office.jpg',
  name: 'office.jpg',
  mime: 'image/jpeg',
  alt: 'مبنى الشركة',
  width: 1200,
  height: 800,
  poster: null,
};

function draw(blocks: Block[], media: MediaRef[] = [], at = '/') {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <Blocks blocks={blocks} media={media} />
    </MemoryRouter>,
  );
}

describe('Blocks', () => {
  it('draws headings at their level, with the outline’s ids', () => {
    const blocks: Block[] = [
      { type: 'heading', level: 2, text: 'قصتنا' },
      { type: 'paragraph', text: 'نص' },
      { type: 'heading', level: 3, text: 'قصتنا' },
      { type: 'heading', level: 4, text: 'Our values!' },
    ];
    draw(blocks);
    const ids = outlineOf(blocks).map((h) => h.id);
    expect(ids).toEqual(['قصتنا', 'قصتنا-2', 'our-values']);
    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('id', ids[0]);
    expect(screen.getByRole('heading', { level: 3 })).toHaveAttribute('id', ids[1]);
    expect(screen.getByRole('heading', { level: 4 })).toHaveAttribute('id', ids[2]);
  });

  it('formats a paragraph inline: bold, italic, new lines, links on the site and elsewhere', () => {
    const { container } = draw([
      {
        type: 'paragraph',
        text: 'نص **عريض** و*مائل* و[من نحن](/about) و[موقع](https://example.com)\nسطر ثان',
      },
    ]);
    expect(container.querySelector('strong')).toHaveTextContent('عريض');
    expect(container.querySelector('em')).toHaveTextContent('مائل');
    expect(container.querySelector('p br')).not.toBeNull();
    const inside = screen.getByRole('link', { name: 'من نحن' });
    expect(inside).toHaveAttribute('href', '/about');
    expect(inside).not.toHaveAttribute('target');
    const outside = screen.getByRole('link', { name: 'موقع' });
    expect(outside).toHaveAttribute('href', 'https://example.com');
    expect(outside).toHaveAttribute('target', '_blank');
    expect(outside).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('keeps a javascript: link as its text, never a link', () => {
    const { container } = draw([{ type: 'paragraph', text: 'انقر [هنا](javascript:alert(1))' }]);
    expect(screen.queryByRole('link')).toBeNull();
    expect(container).toHaveTextContent('انقر [هنا](javascript:alert(1))');
    expect(container.innerHTML).not.toContain('href="javascript');
  });

  it('draws lists, quotes with their source, dividers and button links', () => {
    const { container } = draw([
      { type: 'list', style: 'bullet', items: ['الأمانة', 'الإتقان'] },
      { type: 'list', style: 'number', items: ['أولًا', 'ثانيًا', 'ثالثًا'] },
      { type: 'quote', text: 'العلم **نور**', cite: 'مثل عربي' },
      { type: 'divider' },
      { type: 'button', label: 'تواصل معنا', href: '/contact' },
      { type: 'button', label: 'خطر', href: 'javascript:alert(1)' },
    ]);
    expect(container.querySelectorAll('ul > li')).toHaveLength(2);
    expect(container.querySelectorAll('ol > li')).toHaveLength(3);
    expect(container.querySelector('blockquote strong')).toHaveTextContent('نور');
    expect(container.querySelector('figcaption cite')).toHaveTextContent('مثل عربي');
    expect(screen.getByRole('separator')).toBeInTheDocument();
    const button = screen.getByRole('link', { name: 'تواصل معنا' });
    expect(button).toHaveAttribute('href', '/contact');
    expect(button).toHaveClass('button');
    expect(screen.queryByText('خطر')).toBeNull();
  });

  it('draws an image from the media list, its own alt text first, lazily; skips a missing one', () => {
    const { container } = draw(
      [
        { type: 'image', mediaId: photo.id, alt: 'واجهة المبنى', caption: 'مقرنا في الرياض' },
        { type: 'image', mediaId: photo.id },
        { type: 'image', mediaId: '22222222-2222-4222-8222-222222222222', caption: 'مفقودة' },
      ],
      [photo],
    );
    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute('src', photo.url);
    expect(images[0]).toHaveAttribute('alt', 'واجهة المبنى');
    expect(images[0]).toHaveAttribute('width', '1200');
    expect(images[0]).toHaveAttribute('height', '800');
    expect(images[0]).toHaveAttribute('loading', 'lazy');
    expect(images[0]).toHaveAttribute('decoding', 'async');
    expect(images[1]).toHaveAttribute('alt', 'مبنى الشركة');
    expect(screen.getByText('مقرنا في الرياض').tagName).toBe('FIGCAPTION');
    expect(screen.queryByText('مفقودة')).toBeNull();
  });

  it('embeds YouTube and Vimeo only, titled by the caption or the word for a video', () => {
    const { container } = draw([
      { type: 'video', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', caption: 'جولة' },
      { type: 'video', url: 'https://vimeo.com/76979871' },
      { type: 'video', url: 'https://example.com/clip.mp4', caption: 'ليس هنا' },
    ]);
    const frames = container.querySelectorAll('iframe');
    expect(frames).toHaveLength(2);
    expect(frames[0]).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(frames[0]).toHaveAttribute('title', 'جولة');
    expect(frames[0]).toHaveAttribute('loading', 'lazy');
    expect(frames[0]).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(frames[0]?.getAttribute('allow')).toContain('fullscreen');
    expect(frames[1]).toHaveAttribute('src', 'https://player.vimeo.com/video/76979871');
    expect(frames[1]).toHaveAttribute('title', 'فيديو');
    expect(screen.queryByText('ليس هنا')).toBeNull();
  });

  it('titles a video in English on an English page', () => {
    const { container } = draw(
      [{ type: 'video', url: 'https://youtu.be/dQw4w9WgXcQ' }],
      [],
      '/en/blog/x',
    );
    expect(container.querySelector('iframe')).toHaveAttribute('title', 'Video');
  });

  it('draws questions and answers as disclosures', () => {
    const { container } = draw([
      {
        type: 'faq',
        items: [
          { question: 'كم المدة؟', answer: 'أسبوع **تقريبًا**' },
          { question: 'هل يوجد ضمان؟', answer: 'نعم' },
        ],
      },
    ]);
    const items = container.querySelectorAll('details');
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector('summary')).toHaveTextContent('كم المدة؟');
    expect(items[0]?.querySelector('strong')).toHaveTextContent('تقريبًا');
  });
});
