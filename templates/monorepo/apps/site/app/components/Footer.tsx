import { isExternalHref, safeHref } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import type { Site, SocialLinks } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { useLocation } from 'react-router';
import { stringsFor, t } from '../lib/i18n';
import { isCurrent, telHref, whatsappHref } from '../lib/links';
import { ContentLink } from './ContentLink';
import { Icon } from './Icon';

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

const LINK = 'inline-flex min-h-11 items-center gap-2 text-ink-2 hover:text-brand hover:underline';
const HEADING = 'mb-3 font-display text-sm font-semibold text-ink';

/**
 * The foot of every page: the name and the line under it, the CMS's footer menu, how to reach the
 * site's people, its accounts, the RSS feed and the rights line (the year in Riyadh, `year`).
 */
export function Footer({ site, locale, year }: { site: Site; locale: Locale; year: string }) {
  const words = stringsFor(locale);
  const { pathname } = useLocation();
  const accounts = SOCIAL.flatMap((key) => {
    const href = safeHref(site.social[key] ?? '');
    return href && isExternalHref(href) ? [{ key, href }] : [];
  });
  const contact = site.email || site.phone || site.whatsapp || site.address;
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="font-display text-lg font-bold text-ink">{site.name}</p>
          {site.tagline && <p className="mt-2 text-muted">{site.tagline}</p>}
        </div>
        {site.menus.footer.length > 0 && (
          <nav aria-label={words.footer.menu}>
            <h2 className={HEADING}>{words.footer.menu}</h2>
            <ul>
              {site.menus.footer.map((item, i) => (
                <li key={i}>
                  <ContentLink
                    href={item.href}
                    className={LINK}
                    aria-current={isCurrent(item.href, pathname) ? 'page' : undefined}
                  >
                    {item.label}
                  </ContentLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {contact && (
          <div>
            <h2 className={HEADING}>{words.contact.info}</h2>
            <ul>
              {site.email && (
                <li>
                  <a href={`mailto:${site.email}`} className={LINK}>
                    <Icon name="mail" size={18} />
                    <span dir="ltr">{site.email}</span>
                  </a>
                </li>
              )}
              {site.phone && (
                <li>
                  <a href={telHref(site.phone)} className={LINK}>
                    <span className="text-muted">{words.contact.phone}</span>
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
                    <Icon name="message" size={18} />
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
          </div>
        )}
        <div>
          <h2 className={HEADING}>{words.footer.follow}</h2>
          <ul>
            {accounts.map((a) => (
              <li key={a.key}>
                <a href={a.href} target="_blank" rel="me noopener" className={LINK}>
                  {words.social[a.key]}
                </a>
              </li>
            ))}
            <li>
              <a href={sitePaths.rss(locale)} className={LINK}>
                <Icon name="link" size={18} />
                {words.footer.rss}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line-soft">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-faint sm:px-6">
          {t(words.footer.rights, { year, name: site.name })}
        </p>
      </div>
    </footer>
  );
}
