import { isExternalHref, mailHref, safeHref, telHref, whatsappHref } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import type { MenuItem, Site, SocialLinks } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { Fragment } from 'react';
import { useLocation } from 'react-router';
import { stringsFor, t } from '../lib/i18n';
import { isCurrent, isLegal } from '../lib/links';
import { GROUNDS } from '../lib/look';
import { isOpen, whatsappChat } from '../lib/options';
import { COLUMN } from '../lib/ui';
import { ConsentLink } from './Consent';
import { ContentLink } from './ContentLink';
import { FooterLicences, FooterMap, FooterPictures } from './FooterParts';
import { Icon } from './Icon';
import { Offices } from './Offices';

/** The accounts a site can list, in the order the footer shows them. */
const SOCIAL: (keyof SocialLinks)[] = [
  'x',
  'instagram',
  'snapchat',
  'tiktok',
  'linkedin',
  'youtube',
  'facebook',
];

/** How a row is split on a wide screen; on a phone its cells are one under the other. */
const LAYOUTS: Record<Site['look']['footer']['rows'][number]['layout'], string> = {
  '1': '',
  '1-1': 'sm:grid-cols-2',
  '1-1-1': 'sm:grid-cols-2 lg:grid-cols-3',
  '1-1-1-1': 'sm:grid-cols-2 lg:grid-cols-4',
  '1-1-1-1-1': 'sm:grid-cols-2 lg:grid-cols-5',
  '2-1': 'sm:grid-cols-[2fr_1fr]',
  '1-2': 'sm:grid-cols-[1fr_2fr]',
  '2-1-1': 'sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]',
  '1-1-2': 'sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr]',
};
const SPACES = { tight: 'py-6', normal: 'py-12', wide: 'py-20' } as const;
type Item = Site['look']['footer']['rows'][number]['cells'][number]['items'][number];
const LINK = 'inline-flex min-h-11 items-center gap-2 text-ink-2 hover:text-brand hover:underline';
const HEADING = 'mb-3 font-display text-sm font-semibold text-ink';
/** The footer's menu longer than this stands in as many columns as its place has room for. */
const LONG_LIST = 5;

/** A link of the footer's menu; one whose page is not open stays as the title of those under it. */
function MenuLink({ item, pathname }: { item: MenuItem; pathname: string }) {
  return (
    <ContentLink
      href={item.href}
      className={item.href ? LINK : 'flex min-h-11 items-center font-medium text-ink'}
      aria-current={isCurrent(item.href, pathname) ? 'page' : undefined}
    >
      {item.label}
    </ContentLink>
  );
}

/**
 * The foot of every page: the rows the identity chose, each split as it said, each cell its items
 * one under the other (the name and its line, the footer menu, how to reach the site's people, its
 * accounts and RSS, its hours, a map, pictures, its licences, words or a button of its own), then the rights line (the year in
 * Riyadh, `year`), the footer menu beside it if wanted, and the way back to what the visitor said
 * of being measured. Nothing with nothing to show takes room.
 */
export function Footer({
  site,
  locale,
  year,
  bare = false,
}: {
  site: Site;
  locale: Locale;
  year: string;
  /** Only the rights line, with the terms and the policies of the footer's menu. */
  bare?: boolean;
}) {
  const words = stringsFor(locale, site);
  const { pathname } = useLocation();
  const accounts = SOCIAL.flatMap((key) => {
    const href = safeHref(site.social[key] ?? '');
    return href && isExternalHref(href) ? [{ key, href }] : [];
  });
  const look = site.look.footer;
  const logo = look.ground === 'light' ? null : site.look.darkLogo;
  const hours = site.seo.business.hours.filter((h) => h.days.length > 0);
  const rss = look.rss && isOpen(site.options, 'blog');
  const every = site.menus.footer.flatMap((i) => [i, ...(i.children ?? [])]).filter((i) => i.href);
  const beside = bare ? every.filter(isLegal) : look.legalLinks ? every : [];

  /** One item of the footer, by what it shows; nothing when it has nothing to show. */
  const item = (c: Item) => {
    switch (c.kind) {
      case 'about':
        return (
          <div>
            {c.title && <h2 className={HEADING}>{c.title}</h2>}
            {logo ? (
              <img
                src={logo.url}
                alt={site.name}
                width={logo.width ?? undefined}
                height={logo.height ?? undefined}
                loading="lazy"
                className="h-9 w-auto max-w-48 object-contain"
              />
            ) : (
              <p className="font-display text-lg font-bold text-ink">{site.name}</p>
            )}
            {site.tagline && <p className="mt-2 text-muted">{site.tagline}</p>}
          </div>
        );
      case 'links':
        if (site.menus.footer.length === 0) return null;
        return (
          <nav aria-label={c.title ?? words.footer.menu}>
            <h2 className={HEADING}>{c.title ?? words.footer.menu}</h2>
            <ul
              className={
                site.menus.footer.length > LONG_LIST
                  ? 'grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-6'
                  : undefined
              }
            >
              {site.menus.footer.map((item, i) => (
                <li key={i}>
                  <MenuLink item={item} pathname={pathname} />
                  {item.children?.length ? (
                    <ul className="mb-2 border-s border-line ps-4">
                      {item.children.map((child, j) => (
                        <li key={j}>
                          <MenuLink item={child} pathname={pathname} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </nav>
        );
      case 'contact':
        if (!(site.email || site.phone || site.whatsapp || site.address || site.offices.length > 0))
          return null;
        return (
          <div>
            <h2 className={HEADING}>{c.title ?? words.contact.info}</h2>
            <ul>
              {site.email && (
                <li>
                  <a href={mailHref(site.email)} className={LINK}>
                    <Icon name="mail" size={18} />
                    <span dir="ltr">{site.email}</span>
                  </a>
                </li>
              )}
              {site.phone && (
                <li>
                  <a href={telHref(site.phone)} className={LINK}>
                    <Icon name="phone" size={18} />
                    <span className="sr-only">{words.contact.phone}</span>
                    <span dir="ltr">{site.phone}</span>
                  </a>
                </li>
              )}
              {site.whatsapp && (
                <li>
                  <a
                    href={whatsappHref(site.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={LINK}
                  >
                    <Icon name="whatsapp" size={18} />
                    {words.contact.whatsapp}
                  </a>
                </li>
              )}
              {site.address && (
                <li className="mt-1 text-muted">
                  <span className="sr-only">{words.contact.address}: </span>
                  {site.address}
                </li>
              )}
            </ul>
            <Offices offices={site.offices} className="mt-1" />
          </div>
        );
      case 'social':
        if (accounts.length === 0 && !rss) return null;
        return (
          <div>
            <h2 className={HEADING}>{c.title ?? words.footer.follow}</h2>
            <ul className="flex flex-wrap gap-2">
              {accounts.map((a) => (
                <li key={a.key}>
                  <a
                    href={a.href}
                    target="_blank"
                    rel="me noopener"
                    title={words.social[a.key]}
                    className="flex size-11 items-center justify-center rounded-control border border-line text-ink-2 hover:border-brand hover:text-brand"
                  >
                    <Icon name={a.key} />
                    <span className="sr-only">{words.social[a.key]}</span>
                  </a>
                </li>
              ))}
            </ul>
            {rss && (
              <a href={sitePaths.rss(locale)} className={`${LINK} mt-2`}>
                <Icon name="link" size={18} />
                {words.footer.rss}
              </a>
            )}
          </div>
        );
      case 'hours':
        if (hours.length === 0) return null;
        return (
          <div>
            <h2 className={HEADING}>{c.title ?? words.footer.hours}</h2>
            <dl className="flex flex-col gap-2 text-ink-2">
              {hours.map((h, i) => (
                <div key={i}>
                  <dt>
                    {h.days.map((d) => words.footer.days[d]).join(locale === 'ar' ? '، ' : ', ')}
                  </dt>
                  <dd dir="ltr" className="num text-end text-muted rtl:text-start">
                    {h.opens} – {h.closes}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        );
      case 'text':
        if (!c.title && !c.text) return null;
        return (
          <div>
            {c.title && <h2 className={HEADING}>{c.title}</h2>}
            {c.text && <p className="whitespace-pre-line text-muted">{c.text}</p>}
          </div>
        );
      case 'button':
        if (!c.button) return null;
        return (
          <div>
            {c.title && <h2 className={HEADING}>{c.title}</h2>}
            <ContentLink
              href={c.button.href}
              className="inline-flex min-h-11 items-center rounded-control bg-accent-fill px-5 font-semibold text-on-accent hover:opacity-90"
            >
              {c.button.label}
            </ContentLink>
          </div>
        );
      case 'map':
        if (!c.map) return null;
        return (
          <div>
            <h2 className={HEADING}>{c.title ?? words.footer.map}</h2>
            <FooterMap map={c.map} title={c.title ?? words.footer.map} />
          </div>
        );
      case 'images':
        if (c.images.length === 0) return null;
        return (
          <div>
            {c.title && <h2 className={HEADING}>{c.title}</h2>}
            <FooterPictures images={c.images} size={c.size} />
          </div>
        );
      case 'licences':
        if (c.licences.length === 0) return null;
        return (
          <div>
            <h2 className={HEADING}>{c.title ?? words.footer.licences}</h2>
            <FooterLicences licences={c.licences} size={c.size} />
          </div>
        );
    }
  };
  return (
    <footer className={`mt-auto border-t ${GROUNDS[look.ground]}`}>
      {(bare ? [] : look.rows).map((row, r) => {
        const cells = row.cells.map((cell) =>
          cell.items.flatMap((it, i) => {
            const drawn = item(it);
            return drawn ? [<Fragment key={i}>{drawn}</Fragment>] : [];
          }),
        );
        // A row with nothing to show takes no room.
        if (cells.every((c) => c.length === 0)) return null;
        return (
          <div
            key={r}
            className={row.ground === 'inherit' ? '' : `border-t ${GROUNDS[row.ground]}`}
          >
            <div className={`${COLUMN} grid gap-10 ${SPACES[row.space]} ${LAYOUTS[row.layout]}`}>
              {row.cells.map((cell, c) => (
                <div
                  key={c}
                  className={`flex flex-col gap-8 ${cell.phoneHidden ? 'max-sm:hidden' : ''}`}
                >
                  {cells[c]}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <div className="border-t border-line-soft">
        {/* The button that opens a chat stands over this line's end: its words stop before it. */}
        <p
          className={`${COLUMN} flex flex-wrap items-center gap-x-4 gap-y-1 py-5 text-sm text-faint ${whatsappChat(site) ? 'max-sm:pe-20' : ''}`}
        >
          <span>{t(words.footer.rights, { year, name: site.name })}</span>
          {look.note && <span>{look.note}</span>}
          {beside.map((link, i) => (
            <ContentLink key={i} href={link.href} className="hover:text-brand hover:underline">
              {link.label}
            </ContentLink>
          ))}
          <ConsentLink tracking={site.tracking} locale={locale} />
        </p>
      </div>
    </footer>
  );
}
