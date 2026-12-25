import { mailHref, telHref, whatsappHref } from '@rawasi/cms';
import type { Site } from '@starter/api-types';
import { sitePaths, splitLocale } from '@starter/shared';
import { useEffect, useId, useRef } from 'react';
import { data, Form, redirect, useNavigation } from 'react-router';
import type { Route } from './+types/contact';
import { Icon } from '../components/Icon';
import { PageTitle } from '../components/PageTitle';
import { siteApi } from '../lib/api.server';
import { privateHeaders } from '../lib/cache';
import {
  contactErrors,
  contactMessage,
  HONEYPOT,
  readContactForm,
  type ContactErrors,
  type ContactField,
  type ContactValues,
} from '../lib/contact';
import { stringsFor, useStrings } from '../lib/i18n';
import { everyLanguage } from '../lib/languages';
import { useTell } from '../lib/moments';
import { pageWords } from '../lib/options';
import { metaFor } from '../lib/seo';
import { openPage } from '../lib/site.server';

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { locale } = splitLocale(url.pathname);
  await openPage('contact', { request, context });
  return {
    locale,
    /** The number of the message that arrived, once it has. */
    sent: url.searchParams.get('sent'),
    languages: everyLanguage(sitePaths.contact),
  };
}

/**
 * The form's message to the API; then back to the page with its number (`?sent=`: Post/Redirect/Get,
 * so a reload sends nothing twice), or the form again with what to correct, in the page's words.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const { locale } = splitLocale(new URL(request.url).pathname);
  await openPage('contact', { request, context });
  const { values, website } = readContactForm(await request.formData());
  try {
    const message = contactMessage(values, website, locale);
    const { id } = await siteApi(locale, request).sendMessage(message);
    return redirect(`${sitePaths.contact(locale)}?sent=${id}`, 303);
  } catch (error) {
    const errors = contactErrors(error, values, stringsFor(locale).contact);
    return data({ values, errors }, { status: errors.status });
  }
}

export const headers = privateHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const words = pageWords(site.options, 'contact', stringsFor(loaderData.locale).contact);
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

const INPUT =
  'mt-1.5 block min-h-12 w-full rounded-control border border-field bg-surface px-3.5 text-base text-ink focus:border-brand aria-[invalid=true]:border-danger';

function Field({
  name,
  label,
  values,
  errors,
  required = false,
  optional,
  type = 'text',
  autoComplete,
  inputMode,
  multiline = false,
}: {
  name: ContactField;
  label: string;
  values: ContactValues | undefined;
  errors: ContactErrors['fields'] | undefined;
  required?: boolean;
  optional?: string;
  type?: 'text' | 'email' | 'tel';
  autoComplete?: string;
  inputMode?: 'email' | 'tel';
  multiline?: boolean;
}) {
  const id = `contact-${name}`;
  const error = errors?.[name];
  const shared = {
    id,
    name,
    defaultValue: values?.[name] ?? '',
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
  return (
    <div>
      <label htmlFor={id} className="font-medium text-ink">
        {label}
        {optional && <span className="ms-1 text-sm font-normal text-faint">{optional}</span>}
      </label>
      {multiline ? (
        <textarea {...shared} rows={7} className={`${INPUT} py-3 leading-relaxed`} />
      ) : (
        <input
          {...shared}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          dir={type === 'text' ? undefined : 'ltr'}
          className={`${INPUT} ${type === 'text' ? '' : 'text-start'}`}
        />
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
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
  if (rows.length === 0 && !site.address) return null;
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
    </aside>
  );
}

export default function Contact({ loaderData, actionData, matches }: Route.ComponentProps) {
  const words = useStrings();
  const { site } = matches[0].loaderData;
  const sending = useNavigation().state === 'submitting';
  const { sent } = loaderData;
  useTell(sent ? 'lead' : null, sent ? { id: sent, method: 'form' } : {});
  const form = useRef<HTMLFormElement>(null);
  const errors = actionData?.errors;
  // After a refused send, the first field to correct takes the focus.
  useEffect(() => {
    if (errors) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  return (
    <>
      <PageTitle {...pageWords(site.options, 'contact', words.contact)} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_20rem]">
        {sent ? (
          <p
            role="status"
            className="flex items-start gap-3 self-start rounded-card border border-brand-muted bg-brand-wash p-6 text-lg text-ink"
          >
            <Icon name="check" className="mt-1 text-brand" />
            {words.contact.sent}
          </p>
        ) : (
          <Form
            ref={form}
            method="post"
            noValidate
            className="grid max-w-2xl gap-5 self-start"
            aria-busy={sending || undefined}
          >
            {errors?.form && (
              <p
                role="alert"
                className="rounded-control border border-danger-line bg-danger-soft p-4 text-danger"
              >
                {errors.form}
              </p>
            )}
            <Field
              name="name"
              label={words.contact.name}
              values={actionData?.values}
              errors={errors?.fields}
              required
              autoComplete="name"
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                name="email"
                label={words.contact.email}
                values={actionData?.values}
                errors={errors?.fields}
                type="email"
                inputMode="email"
                autoComplete="email"
              />
              <Field
                name="mobile"
                label={words.contact.mobile}
                values={actionData?.values}
                errors={errors?.fields}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
              />
            </div>
            <Field
              name="subject"
              label={words.contact.subject}
              values={actionData?.values}
              errors={errors?.fields}
              optional={words.contact.optional}
            />
            <Field
              name="body"
              label={words.contact.body}
              values={actionData?.values}
              errors={errors?.fields}
              required
              multiline
            />
            {/* Robots fill every field; people never see this one. */}
            <div aria-hidden="true" className="sr-only">
              <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" defaultValue="" />
            </div>
            <p>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex min-h-12 items-center gap-2 rounded-control bg-brand px-6 font-semibold text-surface hover:bg-brand-hover disabled:bg-brand-muted"
              >
                <Icon name="message" size={18} />
                {sending ? words.contact.sending : words.contact.send}
              </button>
            </p>
          </Form>
        )}
        <Reach site={site} />
      </div>
    </>
  );
}
