import { mailHref, telHref, whatsappHref } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import type { Site } from '@starter/api-types';
import { stringsFor } from '../lib/i18n';
import { Icon } from './Icon';
import { SiteLogo } from './SiteLogo';

const BUTTON = 'inline-flex min-h-12 items-center gap-2 rounded-control px-6 font-semibold';
const OUTLINE = `${BUTTON} border border-line-strong bg-surface text-ink hover:border-brand hover:text-brand`;

/** What visitors read while the staff have closed the site: why, and how to reach its people. */
export function Closed({ site, locale }: { site: Site; locale: Locale }) {
  const words = stringsFor(locale);
  const { title, text } = site.options.closed;
  return (
    <main
      id="main"
      className="ground-tint flex min-h-dvh flex-col items-center justify-center px-5 py-16 text-center"
    >
      <p className="font-display text-2xl font-bold text-ink">
        <SiteLogo site={site} />
      </p>
      <h1 className="mt-10 max-w-2xl font-display text-3xl leading-snug font-bold text-balance text-ink sm:text-5xl sm:leading-snug">
        {title ?? words.closed.title}
      </h1>
      <p className="mt-4 max-w-xl text-lg whitespace-pre-line text-muted">
        {text ?? words.closed.text}
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        {site.whatsapp && (
          <a
            href={whatsappHref(site.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BUTTON} bg-accent-fill text-on-accent hover:opacity-90`}
          >
            <Icon name="whatsapp" />
            {words.contact.whatsapp}
          </a>
        )}
        {site.phone && (
          <a href={telHref(site.phone)} className={OUTLINE}>
            <Icon name="phone" />
            <bdi dir="ltr">{site.phone}</bdi>
          </a>
        )}
        {site.email && (
          <a href={mailHref(site.email)} className={OUTLINE}>
            <Icon name="mail" />
            <bdi dir="ltr">{site.email}</bdi>
          </a>
        )}
      </div>
    </main>
  );
}
