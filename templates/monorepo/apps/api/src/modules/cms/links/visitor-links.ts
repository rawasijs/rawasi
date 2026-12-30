import { hrefOfPath, sitePathOf, type MenuItem } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import { pathIn, placeOf, plainPath, SITE_PAGES } from '../common/site-pages';
import type { LinkTargetDto } from './dto/link.dto';

/** The site's own links (its menus, its buttons) as a visitor gets them. */
export interface VisitorLinks {
  /** The link itself; null when its page is not open to visitors. */
  shown(href: string): string | null;
  /** The same, to the page in the visitor's language where it has one: for a link both share. */
  translated(href: string): string | null;
}

/** An entry in the visitor's language: of the page or the post it translates. */
export interface Twin {
  kind: 'page' | 'post';
  /** The entry linked to. */
  of: string;
  slug: string;
  /** A page's. */
  folder?: string | null;
}

/**
 * Whether visitors would not find a link's page open: a draft, one not yet published, a page of the
 * site that was closed, a contact the settings do not hold. An address the CMS does not know is left
 * as it is: the site may have a page of its own there.
 */
export const isHidden = ({ kind, state }: Pick<LinkTargetDto, 'kind' | 'state'>) =>
  state !== 'open' && (state !== 'missing' || kind === 'contact');

/** One of the site's own pages in another language; null for any other address. */
function ownTwin(path: string, locale: Locale): string | null {
  const place = placeOf(path);
  if (place.kind !== 'own') return null;
  const own = SITE_PAGES[place.key].path;
  // A tag's posts are at the blog too, but they are one language's.
  return pathIn(place.locale, own) === path ? pathIn(locale, own) : null;
}

export function visitorLinks(
  targets: readonly LinkTargetDto[],
  twins: readonly Twin[],
  locale: Locale,
): VisitorLinks {
  const entries = new Map(
    twins.map((t) => [`${t.kind}:${t.of}`, plainPath(t.kind, locale, t.slug, t.folder)]),
  );
  const shown = new Map(targets.map((t) => [t.path, isHidden(t) ? null : t.path]));
  const translated = new Map(
    targets.map((t) => {
      // What is closed is closed in every language.
      const twin =
        t.state === 'closed'
          ? null
          : (ownTwin(t.path, locale) ?? (t.id && entries.get(`${t.kind}:${t.id}`)));
      return [t.path, twin || (shown.get(t.path) ?? null)];
    }),
  );
  const through = (to: ReadonlyMap<string, string | null>) => (href: string) => {
    const path = sitePathOf(href);
    const at = path === null ? undefined : to.get(path);
    if (at === undefined || at === path) return href;
    // Its query and its place in the page stay.
    return at && `${hrefOfPath(at)}${/[?#].*$/s.exec(href.trim())?.[0] ?? ''}`;
  };
  return { shown: through(shown), translated: through(translated) };
}

/**
 * A menu without the links whose page is not open to visitors. One with others under it stays as
 * their title, its link empty.
 */
export function shownItems(items: readonly MenuItem[], links: VisitorLinks): MenuItem[] {
  return items.flatMap(({ children, ...item }) => {
    const under = shownItems(children ?? [], links);
    const href = links.shown(item.href);
    if (href === null && under.length === 0) return [];
    return [{ ...item, href: href ?? '', ...(under.length > 0 ? { children: under } : {}) }];
  });
}
