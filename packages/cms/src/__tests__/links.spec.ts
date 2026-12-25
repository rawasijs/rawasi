import { describe, expect, it } from 'vitest';
import {
  contactHref,
  hrefOfPath,
  linksOf,
  mailHref,
  newSection,
  parseInline,
  readLink,
  safeHref,
  sectionCatalog,
  siteContactOf,
  sitePathOf,
  sitePathsOf,
  telHref,
  whatsappHref,
  writeLink,
  type Block,
  type LinkParts,
} from '../index';

describe('sitePathOf', () => {
  it('writes the same page one way, however its link was written', () => {
    const page = '/من-نحن';
    expect(sitePathOf(page)).toBe(page);
    expect(sitePathOf(`${encodeURI(page)}/?ref=footer#team`)).toBe(page);
    expect(sitePathOf('/blog/tag/vision%202030')).toBe('/blog/tag/vision 2030');
    expect(sitePathOf('/')).toBe('/');
    expect(sitePathOf('/?utm_source=x')).toBe('/');
    expect(sitePathOf('/100%')).toBe('/100%');
  });

  it('is nothing for a link that leaves the site or stays in the page', () => {
    for (const href of [
      '#faq',
      'https://example.com/a',
      '//example.com',
      '/\\example.com',
      '',
      'a',
    ])
      expect(sitePathOf(href), href).toBeNull();
    expect(sitePathOf('/%2Fexample.com')).toBeNull();
    // No page has such an address, and PostgreSQL refuses to look for it.
    expect(sitePathOf('/a%00b')).toBeNull();
  });

  it('gives the pages of a list of links once each', () => {
    expect(sitePathsOf(['/a', '#x', '/a#y', 'https://example.com', '/b/'])).toEqual(['/a', '/b']);
  });
});

describe('hrefOfPath', () => {
  it('stays readable, and never ends the link it is in', () => {
    expect(hrefOfPath('/من-نحن')).toBe('/من-نحن');
    for (const path of ['/blog/tag/vision 2030', '/a(b)', "/it's", '/100%', '/a"b', '/a\\b']) {
      const href = hrefOfPath(path);
      expect(safeHref(href), path).toBe(href);
      expect(sitePathOf(href), path).toBe(path);
      expect(parseInline(`[x](${href})`), path).toEqual([
        { type: 'link', href, children: [{ type: 'text', text: 'x' }] },
      ]);
    }
  });
});

describe('a link as it is picked', () => {
  const same = (href: string, parts: LinkParts) => {
    expect(readLink(href)).toEqual(parts);
    expect(writeLink(parts)).toBe(href);
  };

  it('reads and writes each kind', () => {
    same('/من-نحن', { kind: 'site', path: '/من-نحن' });
    same('#faq', { kind: 'place', anchor: 'faq' });
    same('tel:+966500000001', { kind: 'phone', number: '+966500000001' });
    same('mailto:info@example.com', { kind: 'email', address: 'info@example.com' });
    same('https://example.com/offer?a=1', { kind: 'web', url: 'https://example.com/offer?a=1' });
    same('https://wa.me/966500000001', { kind: 'whatsapp', number: '+966500000001', text: '' });
  });

  it('has the site’s own contacts when no number is given', () => {
    same('/whatsapp', { kind: 'whatsapp', number: '', text: '' });
    same('/call', { kind: 'phone', number: '' });
    same('/email', { kind: 'email', address: '' });
  });

  it('keeps a message whole, and out of the way of the text it is linked from', () => {
    const text = 'السلام عليكم (عميل جديد)، it’s "ok"? 100%';
    for (const number of ['', '+966500000001']) {
      const href = writeLink({ kind: 'whatsapp', number, text })!;
      expect(safeHref(href)).toBe(href);
      expect(readLink(href)).toEqual({ kind: 'whatsapp', number, text });
      expect(parseInline(`[راسلنا](${href})`)[0]).toMatchObject({ type: 'link', href });
    }
  });

  it('is read whatever it is: neither a page nor a chat, or cut through an emoji', () => {
    same('/%2Fexample.com', { kind: 'web', url: '/%2Fexample.com' });
    expect(writeLink({ kind: 'whatsapp', number: '', text: 'أهلًا \ud83d' })).toBe(
      writeLink({ kind: 'whatsapp', number: '', text: 'أهلًا ' }),
    );
  });

  it('knows a WhatsApp address however it was copied, and not a business’s short link', () => {
    const chat = { kind: 'whatsapp', number: '+966500000001', text: 'hi' };
    expect(readLink('https://api.whatsapp.com/send?phone=966500000001&text=hi')).toEqual(chat);
    expect(readLink('https://web.whatsapp.com/send/?phone=%2B966500000001&text=hi')).toEqual(chat);
    expect(readLink('https://wa.me/message/ABCDEF')).toMatchObject({ kind: 'web' });
    expect(readLink('https://api.whatsapp.com/send?text=hi')).toMatchObject({ kind: 'web' });
  });

  it('takes a number and an address as people type them', () => {
    expect(writeLink({ kind: 'phone', number: '+966 50 000 0001' })).toBe('tel:+966500000001');
    expect(writeLink({ kind: 'web', url: ' example.com/عرض ' })).toBe('https://example.com/عرض');
    expect(writeLink({ kind: 'web', url: '/about?x=1#team' })).toBe('/about?x=1#team');
    expect(writeLink({ kind: 'place', anchor: '#faq' })).toBe('#faq');
  });

  it('is nothing while it is not whole, or not one a page may carry', () => {
    expect(readLink('javascript:alert(1)')).toBeNull();
    expect(readLink('')).toBeNull();
    expect(writeLink({ kind: 'whatsapp', number: 'x', text: '' })).toBeNull();
    expect(writeLink({ kind: 'phone', number: '-' })).toBeNull();
    expect(writeLink({ kind: 'email', address: 'info' })).toBeNull();
    expect(writeLink({ kind: 'web', url: 'javascript:alert(1)' })).toBeNull();
    expect(writeLink({ kind: 'web', url: 'عرض' })).toBeNull();
    expect(writeLink({ kind: 'place', anchor: '' })).toBeNull();
  });
});

describe('the site’s own contacts', () => {
  const details = {
    whatsapp: '+966500000001',
    phone: '+966 11 000 0001',
    email: 'info@example.com',
  };

  it('are opened as the settings hold them', () => {
    expect(contactHref('/whatsapp', details)).toBe('https://wa.me/966500000001');
    expect(contactHref('/whatsapp?text=%D8%A3', details)).toBe(
      'https://wa.me/966500000001?text=%D8%A3',
    );
    expect(contactHref('/call', details)).toBe('tel:+966110000001');
    expect(contactHref('/email', details)).toBe('mailto:info@example.com');
    expect(siteContactOf('/call/')).toBe('phone');
  });

  it('open nothing while the settings hold none, and leave every other link alone', () => {
    expect(contactHref('/whatsapp', { whatsapp: null })).toBeNull();
    expect(contactHref('/email', {})).toBeNull();
    expect(contactHref('/about', {})).toBe('/about');
    expect(contactHref('https://example.com', {})).toBe('https://example.com');
    expect(siteContactOf('/calls')).toBeNull();
  });

  it('writes a number and an address as links', () => {
    expect(whatsappHref('+966 50 000 0001')).toBe('https://wa.me/966500000001');
    expect(telHref('+966 (11) 000-0001')).toBe('tel:+966110000001');
    expect(mailHref(' info@example.com ')).toBe('mailto:info@example.com');
  });
});

describe('linksOf', () => {
  const catalog = sectionCatalog({
    type: 'offer',
    group: 'action',
    fields: [
      { name: 'href', kind: 'link' },
      { name: 'text', kind: 'longText' },
      { name: 'items', kind: 'items', fields: [{ name: 'href', kind: 'link' }] },
    ],
  });

  it('finds the links of texts, buttons and lists, with the field each is in', () => {
    const blocks: Block[] = [
      { type: 'heading', level: 2, text: '[لا](/no)' },
      { type: 'paragraph', text: 'اقرأ **[عنا](/about)** و*[المدونة](/blog)*' },
      { type: 'list', style: 'bullet', items: ['بلا رابط', '[هنا](/here)'] },
      { type: 'quote', text: '[قائل](https://example.com)' },
      { type: 'button', label: 'تواصل', href: '/contact' },
      { type: 'faq', items: [{ question: '[؟](/no)', answer: '[جواب](#more)' }] },
      { type: 'divider' },
    ];
    expect(linksOf(blocks)).toEqual([
      { path: '1.text', href: '/about' },
      { path: '1.text', href: '/blog' },
      { path: '2.items.1', href: '/here' },
      { path: '3.text', href: 'https://example.com' },
      { path: '4.href', href: '/contact' },
      { path: '5.items.0.answer', href: '#more' },
    ]);
  });

  it('finds a section’s, its entries’ and what phones show instead, hidden ones too', () => {
    const section = newSection(catalog.offer!);
    const blocks: Block[] = [
      {
        ...section,
        style: { ...section.style, hidden: true },
        data: { href: '/a', text: '[نص](/not-a-link)', items: [{ href: '/b' }, { href: '' }] },
        phone: { href: 'tel:+966500000001', items: [{}, { href: '/c' }] },
      },
    ];
    expect(linksOf(blocks, catalog)).toEqual([
      { path: '0.data.href', href: '/a' },
      { path: '0.data.items.0.href', href: '/b' },
      { path: '0.phone.href', href: 'tel:+966500000001' },
      { path: '0.phone.items.1.href', href: '/c' },
    ]);
    // A type the catalog no longer has: nothing is known of its fields.
    expect(linksOf(blocks)).toEqual([]);
  });
});
