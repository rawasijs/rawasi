import type { Site } from '@starter/api-types';
import { describe, expect, it } from 'vitest';
import { options, optionsWith } from '../test/site';
import { isClosed, isOpen, pageWords, whatsappChat } from './options';

describe('the site’s options', () => {
  it('has its own pages open until the staff close them', () => {
    expect(isOpen(undefined, 'blog')).toBe(true);
    expect(isOpen(options, 'blog')).toBe(true);
    expect(isOpen(optionsWith('blog', { enabled: false }), 'blog')).toBe(false);
    expect(isOpen(optionsWith('blog', { enabled: false }), 'contact')).toBe(true);
  });

  it('names a page as the staff did, else in the site’s own words', () => {
    const usual = { title: 'المدونة', subtitle: 'أخبارنا ومقالاتنا.' };
    expect(pageWords(options, 'blog', usual)).toEqual(usual);
    expect(pageWords(optionsWith('blog', { title: 'المركز الإعلامي' }), 'blog', usual)).toEqual({
      ...usual,
      title: 'المركز الإعلامي',
    });
    expect(pageWords(undefined, 'search', { title: 'البحث' })).toEqual({
      title: 'البحث',
      subtitle: '',
    });
  });

  it('opens a chat with the message written, while there is a number and the button is on', () => {
    const site = (whatsapp: string | null, button: Partial<Site['options']['whatsapp']> = {}) => ({
      whatsapp,
      options: { ...options, whatsapp: { ...options.whatsapp, ...button } },
    });
    expect(whatsappChat(site('+966551234567'))).toEqual({
      href: 'https://wa.me/966551234567',
      label: null,
    });
    expect(whatsappChat(site('+966551234567', { label: 'اسألنا', message: 'مرحبًا' }))).toEqual({
      href: `https://wa.me/966551234567?text=${encodeURIComponent('مرحبًا')}`,
      label: 'اسألنا',
    });
    expect(whatsappChat(site('+966551234567', { enabled: false }))).toBeNull();
    expect(whatsappChat(site(null))).toBeNull();
  });

  it('closes every address but the previews and the studio', () => {
    const closed = { ...options, closed: { ...options.closed, enabled: true } };
    for (const path of ['/', '/en', '/blog', '/en/contact', '/previews', '/studio-tour'])
      expect(isClosed(closed, path), path).toBe(true);
    for (const path of ['/preview', '/en/preview', '/studio', '/en/studio/'])
      expect(isClosed(closed, path), path).toBe(false);
    expect(isClosed(options, '/')).toBe(false);
    expect(isClosed(undefined, '/')).toBe(false);
  });
});
