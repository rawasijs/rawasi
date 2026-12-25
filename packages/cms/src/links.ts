import type { Block } from './blocks';
import { parseInline, safeHref, type InlineNode } from './inline';
import {
  CORE_SECTIONS,
  sectionItems,
  type SectionCatalog,
  type SectionData,
  type SectionField,
} from './sections';

/**
 * What a site's links lead to: the pages of the site a body, a menu or a button opens, and the ways
 * to reach its people. The API keeps the pages each body leads to (so a page is not taken off the
 * site while others lead to it), the admin shows a link by its page's title, the site draws it.
 */

/**
 * The site's own contacts as addresses: a button that opens one follows the settings, so a number
 * is changed once for every button. `/whatsapp?text=…` starts the message.
 */
export const SITE_CONTACTS = { whatsapp: '/whatsapp', phone: '/call', email: '/email' } as const;
export type SiteContact = keyof typeof SITE_CONTACTS;

/** What the settings hold of them. */
export type SiteContactDetails = Partial<Record<SiteContact, string | null>>;

/**
 * The page of the site a link opens, written one way so that two links can be compared: decoded (an
 * Arabic path may be percent-encoded), without its query, its fragment or a trailing slash. Null
 * for a link that leaves the site, stays in the page (`#faq`) or is none.
 */
export function sitePathOf(href: string): string | null {
  const raw = href.trim().split(/[?#]/)[0] ?? '';
  if (!raw.startsWith('/') || /^\/[/\\]/.test(raw)) return null;
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    // A stray `%`: the path as it was typed.
  }
  // `/%2Fhost` decodes to an address elsewhere, `/%00` to one no page can have.
  if (/^\/[/\\]/.test(path) || path.includes('\0')) return null;
  return path.replace(/\/+$/, '') || '/';
}

const CLOSES_A_LINK = /[\s<>"'`()\\]/g;
const escape = (c: string) => {
  const encoded = encodeURIComponent(c);
  return encoded === c
    ? `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`
    : encoded;
};

/** A path as a link carries it: readable (`/من-نحن`), only what would end a link encoded. */
export const hrefOfPath = (path: string): string =>
  path.replace(/%(?![0-9a-f]{2})/gi, '%25').replace(CLOSES_A_LINK, escape);

const digits = (number: string) => number.replace(/\D/g, '');
/** Half an emoji, left by a text that was cut short: no address can hold it. */
const HALVES = /\p{Surrogate}/gu;
const query = (text: string) => {
  const whole = text.replace(HALVES, '');
  return whole ? `?text=${encodeURIComponent(whole).replace(CLOSES_A_LINK, escape)}` : '';
};

/** `https://wa.me/9665…`: a chat with a number written `+9665…`, a message started in it. */
export const whatsappHref = (number: string, text = ''): string =>
  `https://wa.me/${digits(number)}${query(text)}`;

/** `tel:+9665…`: the digits and a leading `+`. */
export const telHref = (number: string): string => `tel:${number.replace(/[^\d+]/g, '')}`;

export const mailHref = (address: string): string => `mailto:${address.trim()}`;

/** What a link opens, as a person picks it. A contact with no number of its own is the site's. */
export type LinkParts =
  | { kind: 'site'; path: string }
  | { kind: 'place'; anchor: string }
  | { kind: 'whatsapp'; number: string; text: string }
  | { kind: 'phone'; number: string }
  | { kind: 'email'; address: string }
  | { kind: 'web'; url: string };

/** `text` of a query, or none: a broken `%` is not a reason to lose the link. */
function textIn(href: string): string {
  const at = href.indexOf('?');
  if (at < 0) return '';
  return new URLSearchParams(href.slice(at + 1).split('#')[0]).get('text') ?? '';
}

/** What a link opens; null for one a page may not carry (`safeHref`). */
export function readLink(value: string): LinkParts | null {
  const href = safeHref(value);
  if (!href) return null;
  if (href.startsWith('#')) return { kind: 'place', anchor: decoded(href.slice(1)) };
  const path = sitePathOf(href);
  if (path === SITE_CONTACTS.whatsapp) return { kind: 'whatsapp', number: '', text: textIn(href) };
  if (path === SITE_CONTACTS.phone) return { kind: 'phone', number: '' };
  if (path === SITE_CONTACTS.email) return { kind: 'email', address: '' };
  if (path) return { kind: 'site', path };
  if (/^tel:/i.test(href)) return { kind: 'phone', number: decoded(href.slice(4)) };
  if (/^mailto:/i.test(href)) return { kind: 'email', address: decoded(href.slice(7)) };
  // `/%2Fhost` is a path that is no page: nothing more is read in it.
  return (/^https?:/i.test(href) && whatsappIn(href)) || { kind: 'web', url: href };
}

const decoded = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** The number and message of a WhatsApp address, however it was copied. */
function whatsappIn(href: string): LinkParts | null {
  const url = new URL(href);
  const host = url.hostname.replace(/^www\./, '');
  const number =
    host === 'wa.me'
      ? url.pathname.slice(1)
      : (host === 'api.whatsapp.com' || host === 'web.whatsapp.com') &&
          /^\/send\/?$/.test(url.pathname)
        ? (url.searchParams.get('phone') ?? '')
        : '';
  // `wa.me/message/…` is a chat of its own, not a number.
  if (!/^\+?\d{6,15}$/.test(number.trim())) return null;
  return {
    kind: 'whatsapp',
    number: `+${digits(number)}`,
    text: url.searchParams.get('text') ?? '',
  };
}

/** The link of what was picked; null while it is not whole (a number with no digits). */
export function writeLink(parts: LinkParts): string | null {
  switch (parts.kind) {
    case 'site':
      return safeHref(hrefOfPath(parts.path));
    case 'place':
      return safeHref(`#${parts.anchor.replace(/^#/, '')}`);
    case 'whatsapp':
      if (!parts.number.trim()) return safeHref(`${SITE_CONTACTS.whatsapp}${query(parts.text)}`);
      return digits(parts.number) ? safeHref(whatsappHref(parts.number, parts.text)) : null;
    case 'phone':
      if (!parts.number.trim()) return SITE_CONTACTS.phone;
      return digits(parts.number) ? safeHref(telHref(parts.number)) : null;
    case 'email':
      if (!parts.address.trim()) return SITE_CONTACTS.email;
      return /^[^\s@]+@[^\s@]+$/.test(parts.address.trim())
        ? safeHref(mailHref(parts.address))
        : null;
    case 'web': {
      const url = parts.url.trim();
      // `example.com/offer`, as people type it.
      const whole = /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+([/?#:]|$)/u.test(url)
        ? `https://${url}`
        : url;
      return safeHref(whole);
    }
  }
}

/** The contact of the site a link asks for, or null: `/whatsapp?text=…` is `whatsapp`. */
export function siteContactOf(href: string): SiteContact | null {
  const path = sitePathOf(href);
  const found = Object.entries(SITE_CONTACTS).find(([, at]) => at === path);
  return (found?.[0] as SiteContact | undefined) ?? null;
}

/**
 * Where a link to one of the site's own contacts leads, from what the settings hold; null when they
 * hold none (there is nothing to open: leave the button out). Any other link is itself.
 */
export function contactHref(href: string, details: SiteContactDetails): string | null {
  const contact = siteContactOf(href);
  if (!contact) return href;
  const value = details[contact];
  if (!value) return null;
  if (contact === 'whatsapp') return whatsappHref(value, textIn(href));
  return contact === 'phone' ? telHref(value) : mailHref(value);
}

/** A link in a body, and the field it is in (`2.href`, `4.data.items.0.href`). */
export interface BodyLink {
  path: string;
  href: string;
}

const linksIn = (nodes: readonly InlineNode[]): string[] =>
  nodes.flatMap((n) => {
    if (n.type === 'link') return [n.href, ...linksIn(n.children)];
    return n.type === 'bold' || n.type === 'italic' ? linksIn(n.children) : [];
  });

const inText = (text: string, path: string): BodyLink[] =>
  text.includes('](') ? linksIn(parseInline(text)).map((href) => ({ path, href })) : [];

/** Every `link` field with something in it, wherever it is in a section's data. */
function linkFieldsOf(
  data: SectionData,
  fields: readonly SectionField[],
  path: string,
): BodyLink[] {
  return fields.flatMap((f) => {
    const at = `${path}.${f.name}`;
    const v = data[f.name];
    if (f.kind === 'link') return typeof v === 'string' && v ? [{ path: at, href: v }] : [];
    if (f.kind !== 'items') return [];
    return sectionItems(data, f.name).flatMap((d, i) =>
      linkFieldsOf(d, f.fields ?? [], `${at}.${i}`),
    );
  });
}

/**
 * Every link a body has, in its order: its buttons, the links in its texts, its sections' (a hidden
 * one's too, and what phones show instead). `path` is where each stands, as `validateBlocks` says it.
 */
export function linksOf(
  blocks: readonly Block[],
  catalog: SectionCatalog = CORE_SECTIONS,
): BodyLink[] {
  return blocks.flatMap((b, i): BodyLink[] => {
    switch (b.type) {
      case 'button':
        return b.href ? [{ path: `${i}.href`, href: b.href }] : [];
      case 'paragraph':
      case 'quote':
        return inText(b.text, `${i}.text`);
      case 'list':
        return b.items.flatMap((text, j) => inText(text, `${i}.items.${j}`));
      case 'faq':
        return b.items.flatMap((q, j) => inText(q.answer, `${i}.items.${j}.answer`));
      case 'section': {
        const fields = catalog[b.section]?.fields ?? [];
        return [
          ...linkFieldsOf(b.data, fields, `${i}.data`),
          ...linkFieldsOf(b.phone ?? {}, fields, `${i}.phone`),
        ];
      }
      default:
        return [];
    }
  });
}

/** The pages of the site some links open, each once, in order. */
export const sitePathsOf = (hrefs: readonly string[]): string[] => [
  ...new Set(hrefs.flatMap((href) => sitePathOf(href) ?? [])),
];
