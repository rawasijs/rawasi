import { describe, expect, it } from 'vitest';
import {
  CONTENT_STATUSES,
  isActiveHref,
  isContentStatus,
  isLive,
  MENU_LIMITS,
  PUBLISH_STATES,
  publishState,
  validateMenu,
} from '../index';

const now = new Date('2026-12-16T09:00:00Z');

describe('publishing', () => {
  it('reads a published entry with a time ahead as scheduled', () => {
    expect(publishState({ status: 'draft', publishedAt: null }, now)).toBe('draft');
    expect(publishState({ status: 'archived', publishedAt: '2026-01-01T00:00:00Z' }, now)).toBe(
      'archived',
    );
    expect(publishState({ status: 'published', publishedAt: '2026-12-16T09:00:00Z' }, now)).toBe(
      'published',
    );
    expect(publishState({ status: 'published', publishedAt: new Date('2026-12-17') }, now)).toBe(
      'scheduled',
    );
    expect(PUBLISH_STATES).toEqual(['draft', 'scheduled', 'published', 'archived']);
  });

  it('shows the public only what is published and due', () => {
    expect(isLive({ status: 'published', publishedAt: '2026-12-16T08:59:59Z' }, now)).toBe(true);
    expect(isLive({ status: 'published', publishedAt: '2026-12-16T09:00:01Z' }, now)).toBe(false);
    expect(isLive({ status: 'published', publishedAt: null }, now)).toBe(false);
    expect(isLive({ status: 'published', publishedAt: 'nonsense' }, now)).toBe(false);
    expect(isLive({ status: 'draft', publishedAt: '2026-01-01T00:00:00Z' }, now)).toBe(false);
  });

  it('knows the stored statuses', () => {
    expect(CONTENT_STATUSES).toEqual(['draft', 'published', 'archived']);
    expect(isContentStatus('published')).toBe(true);
    expect(isContentStatus('scheduled')).toBe(false);
  });
});

describe('menus', () => {
  it('accepts two levels, trimmed, unknown fields dropped', () => {
    const { items, errors } = validateMenu([
      { label: ' الرئيسية ', href: '/', rogue: 'x' },
      {
        label: 'خدماتنا',
        href: '/services',
        children: [{ label: 'الاستشارات', href: '/services/consulting', children: [] }],
      },
      { label: 'تويتر', href: 'https://x.com/example' },
    ]);
    expect(errors).toEqual([]);
    expect(items).toEqual([
      { label: 'الرئيسية', href: '/' },
      {
        label: 'خدماتنا',
        href: '/services',
        children: [{ label: 'الاستشارات', href: '/services/consulting' }],
      },
      { label: 'تويتر', href: 'https://x.com/example' },
    ]);
  });

  it('says what is wrong, and where', () => {
    const deep = { label: 'c', href: '/c', children: [{ label: 'd', href: '/d' }] };
    const { errors } = validateMenu([
      { label: '', href: 'javascript:alert(1)' },
      { label: 'x'.repeat(MENU_LIMITS.label + 1), href: '/x' },
      { label: 'a', href: '/a', children: [deep] },
      'link',
    ]);
    expect(errors).toEqual([
      { path: '0.label', code: 'MENU_LABEL_REQUIRED' },
      { path: '0.href', code: 'MENU_LINK_INVALID' },
      { path: '1.label', code: 'MENU_LABEL_TOO_LONG' },
      { path: '2.children.0.children', code: 'MENU_TOO_DEEP' },
      { path: '3', code: 'MENU_INVALID' },
      { path: '3.label', code: 'MENU_LABEL_REQUIRED' },
      { path: '3.href', code: 'MENU_LINK_INVALID' },
    ]);
    expect(validateMenu('x').errors).toEqual([{ path: '', code: 'MENU_INVALID' }]);
    const many = Array.from({ length: MENU_LIMITS.items + 1 }, () => ({ label: 'a', href: '/' }));
    expect(validateMenu(many).errors).toEqual([{ path: '', code: 'MENU_TOO_MANY' }]);
  });

  it('marks the current link', () => {
    expect(isActiveHref('/blog', '/blog/hello')).toBe(true);
    expect(isActiveHref('/blog/', '/blog')).toBe(true);
    expect(isActiveHref('/blog', '/blogger')).toBe(false);
    expect(isActiveHref('/', '/about')).toBe(false);
    expect(isActiveHref('/', '/')).toBe(true);
    expect(isActiveHref('/en', '/en/about')).toBe(false);
    expect(isActiveHref('/about?x=1', '/about')).toBe(true);
    expect(isActiveHref('https://x.com', '/')).toBe(false);
  });
});
