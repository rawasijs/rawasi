import { isHttpError } from '@rawasi/http';
import { mailHref, telHref, whatsappHref } from '@rawasi/cms';
import type { Locale } from '@rawasi/shared';
import type { PublicForm, Site } from '@starter/api-types';
import { sitePaths, splitLocale } from '@starter/shared';
import { useId } from 'react';
import type { Route } from './+types/contact';
import { MessageForm } from '../components/MessageForm';
import { Offices } from '../components/Offices';
import { PageTitle } from '../components/PageTitle';
import { StaffForm } from '../components/StaffForm';
import { siteApi } from '../lib/api.server';
import { privateHeaders } from '../lib/cache';
import { CONTACT_FIELDS } from '../lib/contact';
import { stringsFor, useStrings } from '../lib/i18n';
import { everyLanguage } from '../lib/languages';
import { receiveMessage } from '../lib/message.server';
import { pageWords } from '../lib/options';
import { metaFor } from '../lib/seo';
import { openPage } from '../lib/site.server';
import { COLUMN } from '../lib/ui';

export async function loader({ url, context }: Route.LoaderArgs) {
  const { locale } = splitLocale(url.pathname);
  const { options } = await openPage('contact', { url, context });
  const { formId } = options.contact;
  return {
    locale,
    languages: everyLanguage(sitePaths.contact),
    form: formId ? await formAt(formId, locale) : null,
  };
}

/** The staff's form for this page; one that is gone leaves the site's own. */
async function formAt(id: string, locale: Locale): Promise<PublicForm | null> {
  try {
    return await siteApi(locale).form(id, { locale });
  } catch (error) {
    if (isHttpError(error) && error.status === 404) return null;
    throw error;
  }
}

/** The form's message to the API, while the page is open. */
export async function action({ request, url, context }: Route.ActionArgs) {
  const { locale } = await openPage('contact', { url, context });
  return receiveMessage({ request, url, context }, siteApi(locale, request));
}

export const headers = privateHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const words = pageWords(site.options, 'contact', stringsFor(loaderData.locale, site).contact);
  return metaFor({
    site,
    siteUrl,
    locale: loaderData.locale,
    path: sitePaths.contact(loaderData.locale),
    title: words.title,
    description: words.subtitle,
    languages: loaderData.languages,
  });
}

/** How to reach the site's people, from its settings. */
function Reach({ site }: { site: Site }) {
  const words = useStrings();
  const id = useId();
  const rows: { label: string; href: string; text: string; external?: boolean }[] = [];
  if (site.email)
    rows.push({ label: words.contact.email, href: mailHref(site.email), text: site.email });
  if (site.phone)
    rows.push({ label: words.contact.phone, href: telHref(site.phone), text: site.phone });
  if (site.whatsapp)
    rows.push({
      label: words.contact.whatsapp,
      href: whatsappHref(site.whatsapp),
      text: site.whatsapp,
      external: true,
    });
  if (rows.length === 0 && !site.address && site.offices.length === 0) return null;
  return (
    <aside
      aria-labelledby={id}
      className="self-start rounded-card border border-line bg-surface p-6"
    >
      <h2 id={id} className="font-display text-lg font-semibold text-ink">
        {words.contact.info}
      </h2>
      <dl className="mt-4 space-y-4">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-sm text-faint">{row.label}</dt>
            <dd>
              <a
                href={row.href}
                dir="ltr"
                className="inline-flex min-h-11 items-center font-medium text-brand hover:underline"
                {...(row.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {row.text}
              </a>
            </dd>
          </div>
        ))}
        {site.address && (
          <div>
            <dt className="text-sm text-faint">{words.contact.address}</dt>
            <dd className="mt-1 text-ink-2">{site.address}</dd>
          </div>
        )}
      </dl>
      <Offices offices={site.offices} className="mt-3" />
    </aside>
  );
}

export default function Contact({ loaderData, matches }: Route.ComponentProps) {
  const words = useStrings();
  const { site } = matches[0].loaderData;
  const { form } = loaderData;
  return (
    <>
      <PageTitle {...pageWords(site.options, 'contact', words.contact)} />
      <div className={`${COLUMN} grid gap-10 py-12 lg:grid-cols-[1fr_20rem]`}>
        <div className="max-w-2xl">
          {form ? (
            <StaffForm at="form" form={form} />
          ) : (
            <MessageForm
              at="form"
              asks={CONTACT_FIELDS}
              required={['name', 'body']}
              button={words.contact.send}
              thanks={words.contact.sent}
              wide
            />
          )}
        </div>
        <Reach site={site} />
      </div>
    </>
  );
}
