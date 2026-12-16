import type { Locale } from '@rawasi/shared';
import type { MenuItem, Site } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { useEffect } from 'react';
import { Link, useLocation, useMatches } from 'react-router';
import { stringsFor } from '../lib/i18n';
import { otherLocale, switchPath } from '../lib/languages';
import { isCurrent } from '../lib/links';
import { ContentLink } from './ContentLink';
import { Icon } from './Icon';

const ITEM =
  'flex min-h-11 items-center gap-1.5 rounded-[10px] px-3 font-medium text-ink-2 hover:bg-sunken hover:text-ink aria-[current=page]:text-brand';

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
      {item.label}
    </ContentLink>
  );
}

/** The wide screen's menu: a link per item; an item with children opens a list (no script needed). */
function DesktopMenu({
  items,
  pathname,
  label,
}: {
  items: MenuItem[];
  pathname: string;
  label: string;
}) {
  return (
    <nav aria-label={label} className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {items.map((item, i) =>
          item.children?.length ? (
            <li key={i} className="relative">
              <details data-menu className="group">
                <summary
                  className={`${ITEM} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                  aria-current={
                    [item, ...item.children].some((c) => isCurrent(c.href, pathname))
                      ? 'page'
                      : undefined
                  }
                >
                  {item.label}
                  <Icon
                    name="down"
                    size={16}
                    className="transition-transform group-open:rotate-180"
                  />
                </summary>
                <ul className="absolute start-0 top-full z-40 mt-2 min-w-56 rounded-[14px] border border-line bg-surface p-2 shadow-lg">
                  {[item, ...item.children].map((child, j) => (
                    <li key={j}>
                      <MenuLink item={child} pathname={pathname} className={`${ITEM} w-full`} />
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ) : (
            <li key={i}>
              <MenuLink item={item} pathname={pathname} className={ITEM} />
            </li>
          ),
        )}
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
      <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-[10px] text-ink-2 hover:bg-sunken [&::-webkit-details-marker]:hidden">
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

/**
 * The bar on every page: the logo (or the name), the CMS's header menu, search, and the switch to
 * the other language (the same entry there when it is translated).
 */
export function Header({ site, locale }: { site: Site; locale: Locale }) {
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
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      <div className="relative mx-auto flex min-h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link
          to={sitePaths.home(locale)}
          className="me-auto flex min-h-11 items-center rounded-[10px] font-display text-lg font-bold text-ink"
        >
          {site.logo ? (
            <img
              src={site.logo.url}
              alt={site.name}
              width={site.logo.width ?? undefined}
              height={site.logo.height ?? undefined}
              className="h-9 w-auto max-w-48 object-contain"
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
        />
        <Link
          to={sitePaths.search(locale)}
          className="flex size-11 items-center justify-center rounded-[10px] text-ink-2 hover:bg-sunken"
          aria-current={isCurrent(sitePaths.search(locale), pathname) ? 'page' : undefined}
        >
          <Icon name="search" />
          <span className="sr-only">{words.nav.search}</span>
        </Link>
        <Link
          to={switchTo}
          lang={other}
          hrefLang={other}
          title={words.nav.switchLanguage}
          className="flex min-h-11 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-ink-2 hover:bg-sunken"
        >
          <Icon name="globe" size={18} />
          {words.otherLanguage}
        </Link>
        <MobileMenu
          key={`m${pathname}`}
          items={site.menus.header}
          pathname={pathname}
          words={words.nav}
        />
      </div>
    </header>
  );
}
