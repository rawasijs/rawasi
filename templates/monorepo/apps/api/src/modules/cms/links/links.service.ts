import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { isLive, publishState, sitePathOf, sitePathsOf, type MenuItem } from '@rawasi/cms';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import { paginated, searchKey, type Locale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import type { Prisma } from '../../../generated/prisma';
import { pageLink } from '../common/content';
import {
  pathIn,
  placeOf,
  plainPath,
  SITE_PAGE_KEYS,
  SITE_PAGES,
  type Place,
  type SitePageKey,
} from '../common/site-pages';
import { slicesOf, type Slice } from '../common/slices';
import { lookLinks, readLook } from '../look/look';
import type { CmsOptionsDto } from '../options/dto/options.dto';
import { pageIsOpen, readOptions } from '../options/options';
import { readTracking } from '../tracking/tracking';
import type {
  BrokenLinkDto,
  LinkLookupQueryDto,
  LinkSourceDto,
  LinkSourceKind,
  LinkSourcesQueryDto,
  LinkState,
  LinkTargetDto,
} from './dto/link.dto';
import {
  CMS_LINKS_REPOSITORY,
  type ICmsLinksRepository,
  type LinkCategoryRow,
  type LinkEntryRow,
  type LinkSettingsRow,
} from './interfaces/links.repository.interface';
import type { ICmsLinksService } from './interfaces/links.service.interface';
import { visitorLinks, type VisitorLinks } from './visitor-links';

/** Places a broken link is named in: the first few, and how many there are. */
const SOURCES_SHOWN = 5;

const source = (from: Partial<LinkSourceDto> & Pick<LinkSourceDto, 'kind'>): LinkSourceDto => ({
  ...{ title: null, locale: null, place: null, id: null },
  ...from,
});

/** A menu's links, those under others too. */
const itemsOf = (items: Prisma.JsonValue): MenuItem[] =>
  (Array.isArray(items) ? (items as unknown as MenuItem[]) : []).flatMap((i) => [
    i,
    ...(i.children ?? []),
  ]);

/** The links the settings hold: the identity's buttons, and where the site's privacy is told. */
function settingsLinks(settings: LinkSettingsRow | null) {
  const { link } = readTracking(settings?.tracking).consent;
  return [
    ...lookLinks(readLook(settings?.look)).map(({ href, ...at }) => ({
      href,
      source: source({ kind: 'look', ...at }),
    })),
    ...(link ? [{ href: link, source: source({ kind: 'consent' }) }] : []),
  ];
}
/** Around every page of the site, which leaves out what leads to a page that is closed. */
const AROUND: readonly LinkSourceKind[] = ['menu', 'look', 'consent'];

/** What two links to one place share, whatever folder their address says. */
const keyOf = (place: Place): string =>
  place.kind === 'page' || place.kind === 'post' || place.kind === 'category'
    ? `${place.kind}:${place.locale}/${place.slug}`
    : place.kind === 'own'
      ? `own:${place.locale}/${place.key}`
      : '';

const notOnTheSite = () =>
  AppError.of(
    HttpStatus.BAD_REQUEST,
    ERROR_CODES.VALIDATION_ERROR,
    'A path on the site, starting with /',
    { field: 'path' },
  );

/**
 * How the site's parts are linked: what there is to link to, what a link opens and whether visitors
 * find it, what leads to a page (before it is taken down), and the links that open nothing.
 */
@Injectable()
export class CmsLinksService implements ICmsLinksService {
  constructor(
    @Inject(CMS_LINKS_REPOSITORY) private readonly links: ICmsLinksRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async lookup(q: ListQuery<LinkLookupQueryDto>) {
    const { locale, search } = q;
    const options = readOptions((await this.links.settings())?.options);
    const key = searchKey(search ?? '');
    const own = SITE_PAGE_KEYS.map((page) => this.own(page, locale, options)).filter(
      (t) => t.state === 'open' && searchKey(t.title ?? '').includes(key),
    );
    const counts = await this.links.counts({ search, locale });
    // A closed blog's posts and categories open nothing.
    const blog = pageIsOpen(options, 'blog');
    const sizes = [own.length, counts.pages, blog ? counts.posts : 0, blog ? counts.categories : 0];
    const [a, b, c, d] = slicesOf(sizes, (q.page - 1) * q.limit, q.limit) as Quarters;
    const [pages, posts, categories] = await Promise.all([
      b.take ? this.links.pages({ search, locale, ...b }) : [],
      c.take ? this.links.posts({ search, locale, ...c }) : [],
      d.take ? this.links.categories({ search, locale, ...d }) : [],
    ]);
    return paginated<LinkTargetDto>(
      [
        ...own.slice(a.skip, a.skip + a.take),
        ...pages.map((p) => this.entry('page', p, options)),
        ...posts.map((p) => this.entry('post', p, options)),
        ...categories.map((k) => this.category(k, options)),
      ],
      sizes.reduce((sum, n) => sum + n, 0),
      q.page,
      q.limit,
    );
  }

  async target(path: string): Promise<LinkTargetDto> {
    const [target] = await this.targetsOf([path]);
    if (!target) throw notOnTheSite();
    return target;
  }

  targetsOf(hrefs: readonly string[]): Promise<LinkTargetDto[]> {
    return this.resolve(sitePathsOf(hrefs));
  }

  async visitorLinks(hrefs: readonly string[], locale: Locale): Promise<VisitorLinks> {
    const targets = await this.targetsOf(hrefs);
    const others = targets.flatMap(({ kind, id, locale: own }) =>
      (kind === 'page' || kind === 'post') && id && own !== locale ? [{ kind, id }] : [],
    );
    const twins = others.length > 0 ? await this.links.translations(others, locale) : [];
    return visitorLinks(
      targets,
      twins.filter((t) => isLive(t, this.now())),
      locale,
    );
  }

  async sources(q: ListQuery<LinkSourcesQueryDto>) {
    const path = sitePathOf(q.path);
    if (!path) throw notOnTheSite();
    const place = placeOf(path);
    const entry =
      place.kind === 'page' || place.kind === 'post'
        ? await this.links.entry(place.kind, place.locale, place.slug)
        : null;
    // A link to an address it had still leads to it, in whatever folder it says, and one to the home
    // page when it is that.
    const slugs = entry ? [entry.slug, ...entry.oldSlugs] : [];
    const keys = new Set([
      ...slugs.map((slug) => `${place.kind}:${entry!.locale}/${slug}`),
      ...(entry?.isHome ? [`own:${entry.locale}/home`] : []),
    ]);
    const leads = (href: string) => {
      const to = sitePathOf(href);
      return to !== null && (to === path || keys.has(keyOf(placeOf(to))));
    };
    const paths = new Set([
      path,
      ...(place.kind === 'page' || place.kind === 'post'
        ? slugs.map((slug) => plainPath(place.kind, entry!.locale, slug))
        : []),
      ...(place.kind === 'page' ? slugs.map((slug) => pageLink(entry!.locale, slug)) : []),
      ...(entry?.isHome ? [pathIn(entry.locale as Locale, '/')] : []),
    ]);
    // A redirect's address has no list of its own: those that name it are read, then told apart.
    const named = [path, ...slugs.map((slug) => `/${slug}`), ...(entry?.isHome ? ['/'] : [])];
    const [settings, menus, redirects, pages, posts, shared] = await Promise.all([
      this.links.settings(),
      this.links.menus(),
      this.links.redirectsTo(named),
      this.links.linkingCount('page', [...paths], entry?.id),
      this.links.linkingCount('post', [...paths], entry?.id),
      this.links.linkingCount('shared', [...paths]),
    ]);
    const first = [
      ...(entry?.isHome ? [source({ kind: 'home', locale: entry.locale })] : []),
      ...menus.flatMap((menu) =>
        itemsOf(menu.items)
          .filter((i) => leads(i.href))
          .map((i) => menuSource(menu, i)),
      ),
      ...settingsLinks(settings).flatMap((b) => (leads(b.href) ? [b.source] : [])),
      ...redirects
        .filter((r) => leads(r.toPath))
        .map((r) => source({ kind: 'redirect', title: r.fromPath, id: r.id })),
    ];
    const [a, b, c, d] = slicesOf(
      [first.length, pages, posts, shared],
      (q.page - 1) * q.limit,
      q.limit,
    ) as Quarters;
    const to = { paths: [...paths], exceptId: entry?.id };
    const [fromPages, fromPosts, fromShared] = await Promise.all([
      b.take ? this.links.linkingTo({ kind: 'page', ...to, ...b }) : [],
      c.take ? this.links.linkingTo({ kind: 'post', ...to, ...c }) : [],
      d.take ? this.links.linkingTo({ kind: 'shared', paths: to.paths, ...d }) : [],
    ]);
    return paginated<LinkSourceDto>(
      [
        ...first.slice(a.skip, a.skip + a.take),
        ...fromPages.map((e) => source({ kind: 'page', ...e })),
        ...fromPosts.map((e) => source({ kind: 'post', ...e })),
        ...fromShared.map((e) => source({ kind: 'shared', ...e })),
      ],
      first.length + pages + posts + shared,
      q.page,
      q.limit,
    );
  }

  async broken(q: ListQuery<PaginationQueryDto>) {
    const [settings, menus, redirects, entries] = await Promise.all([
      this.links.settings(),
      this.links.menus(),
      this.links.redirectsTo(),
      this.links.published(),
    ]);
    const places = new Map<string, LinkSourceDto[]>();
    const meet = (paths: readonly string[], from: LinkSourceDto) => {
      for (const path of paths) places.set(path, [...(places.get(path) ?? []), from]);
    };
    for (const menu of menus)
      for (const item of itemsOf(menu.items))
        meet(sitePathsOf([item.href]), menuSource(menu, item));
    for (const b of settingsLinks(settings)) meet(sitePathsOf([b.href]), b.source);
    for (const { kind, links, ...entry } of entries) meet(links, source({ kind, ...entry }));
    for (const r of redirects)
      meet(sitePathsOf([r.toPath]), source({ kind: 'redirect', title: r.fromPath, id: r.id }));
    const broken = (await this.resolve([...places.keys()]))
      .filter((target) => target.state !== 'open')
      .flatMap((target): BrokenLinkDto[] => {
        const all = (places.get(target.path) ?? []).filter(
          (from) => target.state !== 'closed' || !AROUND.includes(from.kind),
        );
        return all.length > 0
          ? [{ target, sources: all.slice(0, SOURCES_SHOWN), sourcesCount: all.length }]
          : [];
      })
      .sort((a, b) => b.sourcesCount - a.sourcesCount || (a.target.path < b.target.path ? -1 : 1));
    const start = (q.page - 1) * q.limit;
    return paginated(broken.slice(start, start + q.limit), broken.length, q.page, q.limit);
  }

  /** What is at each path (written as `sitePathOf` writes it), in their order. */
  private async resolve(paths: readonly string[]): Promise<LinkTargetDto[]> {
    if (paths.length === 0) return [];
    const places = paths.map((path) => ({ path, place: placeOf(path) }));
    const [settings, found, redirects] = await Promise.all([
      this.links.settings(),
      this.links.at(
        places.flatMap(({ place }) =>
          place.kind === 'page' || place.kind === 'post' || place.kind === 'category'
            ? [{ kind: place.kind, locale: place.locale, slug: place.slug }]
            : [],
        ),
      ),
      this.links.redirectsFrom(paths),
    ]);
    const options = readOptions(settings?.options);
    // By language and slug: MySQL finds a slug whatever its case.
    const at = (e: { locale: string; slug: string }) => `${e.locale}/${e.slug.toLowerCase()}`;
    const pages = new Map(found.pages.map((e) => [at(e), e]));
    const posts = new Map(found.posts.map((e) => [at(e), e]));
    const categories = new Map(found.categories.map((e) => [at(e), e]));
    const old = new Map(found.old.map((o) => [`${o.kind}:${at(o)}`, o.entry]));
    const sentOn = new Set(redirects.map((r) => r.fromPath.toLowerCase()));
    return places.map(({ path, place }): LinkTargetDto => {
      const none: LinkTargetDto = {
        ...{ path, kind: 'site', title: null, locale: null, id: null },
        // Nothing of the site's is there: a redirect may be.
        state: sentOn.has(path.toLowerCase()) ? 'open' : 'missing',
      };
      switch (place.kind) {
        case 'own':
          return { ...this.own(place.key, place.locale, options), path };
        case 'contact':
          return { ...none, kind: 'contact', state: contactState(place.contact, settings) };
        case 'site':
          return { ...none, state: 'open' };
        case 'none':
          return none;
        case 'category': {
          const category = categories.get(at(place));
          return category
            ? { ...this.category(category, options), path }
            : { ...none, kind: 'category', locale: place.locale };
        }
        default: {
          const { kind } = place;
          const entry =
            (kind === 'page' ? pages : posts).get(at(place)) ?? old.get(`${kind}:${at(place)}`);
          return entry
            ? { ...this.entry(kind, entry, options), path }
            : { ...none, kind, locale: place.locale };
        }
      }
    });
  }

  private own(key: SitePageKey, locale: Locale, options: CmsOptionsDto): LinkTargetDto {
    const { path, name } = SITE_PAGES[key];
    const chosen = options.pages.find((p) => p.key === key);
    return {
      path: pathIn(locale, path),
      kind: 'own',
      title: chosen?.title?.[locale] || name[locale],
      state: chosen && !chosen.enabled ? 'closed' : 'open',
      locale,
      id: null,
    };
  }

  private entry(kind: 'page' | 'post', e: LinkEntryRow, options: CmsOptionsDto): LinkTargetDto {
    const state = publishState(e, this.now());
    return {
      path: plainPath(kind, e.locale, e.slug, e.folder),
      kind,
      title: e.title,
      state:
        kind === 'post' && !pageIsOpen(options, 'blog')
          ? 'closed'
          : state === 'published'
            ? 'open'
            : state,
      locale: e.locale,
      id: e.id,
    };
  }

  private category(c: LinkCategoryRow, options: CmsOptionsDto): LinkTargetDto {
    return {
      path: plainPath('category', c.locale, c.slug),
      kind: 'category',
      title: c.name,
      state: pageIsOpen(options, 'blog') ? 'open' : 'closed',
      locale: c.locale,
      id: c.id,
    };
  }
}

type Quarters = [Slice, Slice, Slice, Slice];

const menuSource = (menu: { key: string; locale: string }, item: MenuItem) =>
  source({ kind: 'menu', title: item.label, locale: menu.locale, place: menu.key });

/** A contact opens while the settings hold it. */
const contactState = (
  contact: 'whatsapp' | 'phone' | 'email',
  settings: LinkSettingsRow | null,
): LinkState => (settings?.[contact] ? 'open' : 'missing');
