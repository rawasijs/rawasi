import type { Locale } from '@rawasi/shared';
import type { MenuItem, Site } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useMatches } from 'react-router';
import { stringsFor } from '../lib/i18n';
import { otherLocale, switchPath } from '../lib/languages';
import { fitting } from '../lib/fitting';
import { isCurrent } from '../lib/links';
import { iconName } from '../lib/site';
import { ContentLink } from './ContentLink';
import { Icon } from './Icon';

const ITEM =
  'flex min-h-11 items-center gap-1.5 rounded-control px-3 font-medium text-ink-2 hover:bg-sunken hover:text-ink aria-[current=page]:text-brand whitespace-nowrap';

/** A menu's link, marked when it is the page shown (or one under it). */
function MenuLink({
  item,
  pathname,
  className,
}: {
  item: MenuItem;
  pathname: string;
  className: string;
}) {
  return (
    <ContentLink
      href={item.href}
      className={className}
      aria-current={isCurrent(item.href, pathname) ? 'page' : undefined}
    >
      {item.icon && <Icon name={iconName(item.icon)} size={18} />}
      {item.label}
    </ContentLink>
  );
}

type Look = Site['look']['header'];
const SPACES = {
  tight: { gap: 'gap-0', item: 'px-2', px: 0 },
  normal: { gap: 'gap-1', item: 'px-3', px: 4 },
  wide: { gap: 'gap-3', item: 'px-4', px: 12 },
} as const;
const SIZES = { small: 'text-sm', normal: 'text-base' } as const;
const ALIGNS = { start: 'justify-start', center: 'justify-center', end: 'justify-end' } as const;
/** A list under a link longer than this opens in columns. */
const LONG_LIST = 6;

/** A link with links under it: they open below it, in columns when there are many. */
function Dropdown({
  item,
  pathname,
  className,
  end = false,
}: {
  item: MenuItem;
  pathname: string;
  className: string;
  /** Opens towards the start of the line: it sits at its end. */
  end?: boolean;
}) {
  // The link itself first, then those under it (the «more» list has no link of its own).
  const kids = item.children ?? [];
  const children: MenuItem[] = item.href ? [{ ...item, children: undefined }, ...kids] : kids;
  const wide = children.length > LONG_LIST;
  return (
    <details data-menu className="group">
      <summary
        className={`${className} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
        aria-current={children.some((c) => isCurrent(c.href, pathname)) ? 'page' : undefined}
      >
        {item.icon && <Icon name={iconName(item.icon)} size={18} />}
        {item.label}
        <Icon name="down" size={16} className="transition-transform group-open:rotate-180" />
      </summary>
      <ul
        className={`absolute top-full z-40 mt-2 rounded-card border border-line bg-surface p-2 shadow-lg ${end ? 'end-0' : 'start-0'} ${wide ? 'grid w-[min(40rem,90vw)] grid-cols-2 xl:grid-cols-3' : 'min-w-56'}`}
      >
        {children.map((child, j) => (
          <li key={j}>
            {child.children?.length ? (
              <>
                <MenuLink
                  item={child}
                  pathname={pathname}
                  className={`${ITEM} w-full font-semibold`}
                />
                <ul className="ms-3 border-s border-line ps-1">
                  {child.children.map((sub, k) => (
                    <li key={k}>
                      <MenuLink item={sub} pathname={pathname} className={`${ITEM} w-full`} />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <MenuLink item={child} pathname={pathname} className={`${ITEM} w-full`} />
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The wide screen's menu: a link per item, an item with children a list that opens (no script
 * needed). What does not fit in the bar goes under «more», measured as the bar's room changes;
 * without script every link stays in the bar.
 */
function DesktopMenu({
  items,
  pathname,
  label,
  more,
  look,
}: {
  items: MenuItem[];
  pathname: string;
  label: string;
  more: string;
  look: Pick<Look, 'menuSpace' | 'menuSize' | 'menuAlign' | 'layout'>;
}) {
  const nav = useRef<HTMLElement>(null);
  const ruler = useRef<HTMLUListElement>(null);
  const [shown, setShown] = useState(items.length);
  const space = SPACES[look.menuSpace];
  const item = `${ITEM} ${space.item} ${SIZES[look.menuSize]}`;
  useEffect(() => {
    const el = nav.current;
    const measure = ruler.current;
    if (!el || !measure || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const widths = [...measure.children].map((c) => (c as HTMLElement).offsetWidth);
      const moreWidth = widths.pop() ?? 0;
      const gap = parseFloat(getComputedStyle(measure).columnGap) || 0;
      setShown(fitting(widths, el.clientWidth, gap, moreWidth));
    };
    fit();
    const size = new ResizeObserver(fit);
    size.observe(el);
    return () => size.disconnect();
  }, [items, item]);
  const rest = items.slice(shown);
  const align = look.layout === 'center' ? ALIGNS.start : ALIGNS[look.menuAlign];
  return (
    <nav ref={nav} aria-label={label} className="relative hidden min-w-0 flex-1 lg:block">
      <ul className={`flex items-center overflow-x-clip ${space.gap} ${align}`}>
        {items.slice(0, shown).map((it, i) => (
          <li key={i} className="relative">
            {it.children?.length ? (
              <Dropdown item={it} pathname={pathname} className={item} />
            ) : (
              <MenuLink item={it} pathname={pathname} className={item} />
            )}
          </li>
        ))}
        {rest.length > 0 && (
          <li className="relative">
            <Dropdown
              item={{ label: more, href: '', children: rest }}
              pathname={pathname}
              className={item}
              end
            />
          </li>
        )}
      </ul>
      {/* The links as they would stand, unseen: what decides how many fit. */}
      <ul ref={ruler} aria-hidden="true" className={`invisible absolute top-0 flex ${space.gap}`}>
        {items.map((it, i) => (
          <li key={i} className={item}>
            {it.icon && <span className="size-[18px]" />}
            {it.label}
            {it.children?.length ? <span className="size-4" /> : null}
          </li>
        ))}
        <li className={item}>
          {more}
          <span className="size-4" />
        </li>
      </ul>
    </nav>
  );
}

/** The narrow screen's menu: a button that opens the whole menu below the header. */
function MobileMenu({
  items,
  pathname,
  words,
}: {
  items: MenuItem[];
  pathname: string;
  words: ReturnType<typeof stringsFor>['nav'];
}) {
  return (
    <details data-menu className="group lg:hidden">
      <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-control text-ink-2 hover:bg-sunken [&::-webkit-details-marker]:hidden">
        <Icon name="menu" className="group-open:hidden" />
        <Icon name="close" className="hidden group-open:block" />
        <span className="sr-only group-open:hidden">{words.open}</span>
        <span className="sr-only hidden group-open:inline">{words.close}</span>
      </summary>
      <nav
        aria-label={words.label}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-surface shadow-lg"
      >
        <ul className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          {items.map((item, i) => (
            <li key={i}>
              <MenuLink item={item} pathname={pathname} className={`${ITEM} w-full text-base`} />
              {item.children?.length ? (
                <ul className="ms-4 border-s border-line ps-2">
                  {item.children.map((child, j) => (
                    <li key={j}>
                      <MenuLink item={child} pathname={pathname} className={`${ITEM} w-full`} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}

/** Closes an open menu on a click outside it or on Escape (without script they close on a click). */
function useClosingMenus() {
  useEffect(() => {
    const open = () => document.querySelectorAll<HTMLDetailsElement>('details[data-menu][open]');
    const onClick = (event: MouseEvent) => {
      for (const menu of open())
        if (!(event.target instanceof Node && menu.contains(event.target))) menu.open = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      for (const menu of open()) {
        menu.open = false;
        menu.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
}

const GROUNDS = {
  light: 'bg-surface border-line',
  dark: 'ground-dark border-transparent',
  brand: 'ground-brand border-transparent',
} as const;
const LOGOS = { small: 'h-7 max-w-36', medium: 'h-9 max-w-48', large: 'h-13 max-w-64' } as const;

/** Whether the page has left its top: the bar over a film takes its own ground then. */
function useScrolledAway(watch: boolean): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!watch) return;
    const look = () => setAway(window.scrollY > 24);
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => window.removeEventListener('scroll', look);
  }, [watch]);
  return away;
}

/** The line above the bar: an offer, a holiday. */
function Notice({ notice }: { notice: NonNullable<Site['look']['header']['notice']> }) {
  const line = 'block bg-accent-fill px-4 py-2.5 text-center text-sm font-semibold text-on-accent';
  return notice.href ? (
    <ContentLink href={notice.href} className={`${line} hover:underline`}>
      {notice.text}
    </ContentLink>
  ) : (
    <p className={line}>{notice.text}</p>
  );
}

/**
 * The bar on every page: the logo (or the name), the CMS's header menu, search, and the switch to
 * the other language (the same entry there when it is translated). How it looks and what it holds
 * is the identity's (`site.look.header`); over a page that opens on a film, it lies on the film.
 */
export function Header({
  site,
  locale,
  film = false,
}: {
  site: Site;
  locale: Locale;
  /** The page opens on a film. */
  film?: boolean;
}) {
  const look = site.look.header;
  const over = film && look.overFilm;
  const away = useScrolledAway(over && look.sticky);
  const dark = over || look.ground !== 'light';
  const logo = (dark ? site.look.darkLogo : null) ?? site.logo;
  const words = stringsFor(locale);
  const { pathname } = useLocation();
  const matches = useMatches();
  const other = otherLocale(locale);
  const switchTo = switchPath(
    matches.map((m) => m.loaderData),
    pathname,
    other,
  );
  useClosingMenus();
  const centered = look.layout === 'center';
  return (
    <>
      {look.notice && <Notice notice={look.notice} />}
      {/* Over a film the bar takes no room of its own. */}
      <header
        className={`z-30 border-b transition-colors ${look.sticky ? 'sticky top-0' : 'relative'} ${
          over
            ? `ground-dark border-transparent ${away ? '' : 'bg-transparent!'} -mb-[calc(4rem+1px)]`
            : GROUNDS[look.ground]
        }`}
      >
        <div
          className={`relative mx-auto flex min-h-16 max-w-6xl items-center gap-3 px-4 sm:px-6 ${centered ? 'lg:grid lg:grid-cols-[1fr_auto_1fr]' : ''}`}
        >
          <Link
            to={sitePaths.home(locale)}
            className={`flex min-h-11 shrink-0 items-center rounded-control font-display text-lg font-bold text-ink ${centered ? 'max-lg:me-auto lg:order-2' : 'max-lg:me-auto'}`}
          >
            {logo ? (
              <img
                src={logo.url}
                alt={site.name}
                width={logo.width ?? undefined}
                height={logo.height ?? undefined}
                className={`w-auto object-contain ${LOGOS[look.logoSize]}`}
              />
            ) : (
              site.name
            )}
          </Link>
          {/* A new page closes the menus: their key is the address. */}
          <DesktopMenu
            key={`d${pathname}`}
            items={site.menus.header}
            pathname={pathname}
            label={words.nav.label}
            more={words.nav.more}
            look={look}
          />
          <div className={`flex items-center gap-1 ${centered ? 'lg:order-3 lg:justify-end' : ''}`}>
            {look.search && (
              <Link
                to={sitePaths.search(locale)}
                className="flex size-11 items-center justify-center rounded-control text-ink-2 hover:bg-sunken"
                aria-current={isCurrent(sitePaths.search(locale), pathname) ? 'page' : undefined}
              >
                <Icon name="search" />
                <span className="sr-only">{words.nav.search}</span>
              </Link>
            )}
            {look.language && (
              <Link
                to={switchTo}
                lang={other}
                hrefLang={other}
                title={words.nav.switchLanguage}
                className="flex min-h-11 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium text-ink-2 hover:bg-sunken"
              >
                <Icon name="globe" size={18} />
                {words.otherLanguage}
              </Link>
            )}
            {look.button && (
              <ContentLink
                href={look.button.href}
                className="hidden min-h-11 shrink-0 items-center whitespace-nowrap rounded-control bg-accent-fill px-5 font-semibold text-on-accent hover:opacity-90 sm:flex"
              >
                {look.button.label}
              </ContentLink>
            )}
            <MobileMenu
              key={`m${pathname}`}
              items={site.menus.header}
              pathname={pathname}
              words={words.nav}
            />
          </div>
        </div>
      </header>
    </>
  );
}
