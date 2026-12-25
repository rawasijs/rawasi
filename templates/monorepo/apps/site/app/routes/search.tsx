import type { SearchHit } from '@starter/api-types';
import { sitePaths, splitLocale } from '@starter/shared';
import { Form, Link } from 'react-router';
import type { Route } from './+types/search';
import { Icon } from '../components/Icon';
import { PageTitle } from '../components/PageTitle';
import { Pagination } from '../components/Pagination';
import { siteApi } from '../lib/api.server';
import { privateHeaders } from '../lib/cache';
import { stringsFor, t, useStrings } from '../lib/i18n';
import { everyLanguage } from '../lib/languages';
import { useTell } from '../lib/moments';
import { pageWords } from '../lib/options';
import { metaFor } from '../lib/seo';
import { pageNumber, useSite } from '../lib/site';
import { openPage } from '../lib/site.server';

/** What the API searches for: two characters at least, a hundred at most. */
const MIN_QUERY = 2;
const MAX_QUERY = 100;

/** The search page: the form, then the pages and posts that match `?q=` (none asked below two letters). */
export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { locale } = splitLocale(url.pathname);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_QUERY);
  const page = pageNumber(url.searchParams.get('page')) ?? 1;
  const [, results] = await Promise.all([
    openPage('search', { request, context }),
    q.length >= MIN_QUERY ? siteApi(locale).search({ q, locale, page }) : null,
  ]);
  return { locale, q, results, languages: everyLanguage(sitePaths.search) };
}

export const headers = privateHeaders;

export function meta({ loaderData, matches }: Route.MetaArgs) {
  const { site, siteUrl } = matches[0].loaderData;
  const words = stringsFor(loaderData.locale);
  return metaFor({
    site,
    siteUrl,
    locale: loaderData.locale,
    path: sitePaths.search(loaderData.locale),
    title: loaderData.results
      ? t(words.search.results, { q: loaderData.q })
      : pageWords(site.options, 'search', words.search).title,
    noindex: true,
  });
}

function Hit({ hit }: { hit: SearchHit }) {
  const words = useStrings();
  const href =
    hit.kind === 'post'
      ? sitePaths.post(hit.locale, hit.slug)
      : sitePaths.page(hit.locale, hit.slug);
  return (
    <li className="rounded-card border border-line bg-surface p-5">
      <p className="flex items-center gap-1.5 text-sm text-faint">
        <Icon name={hit.kind} size={16} />
        {words.search.kinds[hit.kind]}
      </p>
      <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">
        <Link to={href} className="hover:text-brand hover:underline">
          {hit.title}
        </Link>
      </h3>
      {hit.excerpt && <p className="mt-1.5 text-muted">{hit.excerpt}</p>}
    </li>
  );
}

export default function Search({ loaderData }: Route.ComponentProps) {
  const words = useStrings();
  const { locale, q, results } = loaderData;
  useTell(results ? 'search' : null, { term: q });
  return (
    <>
      <PageTitle {...pageWords(useSite()?.options, 'search', words.search)}>
        <Form method="get" role="search" className="mt-6 flex max-w-2xl gap-2">
          <label htmlFor="q" className="sr-only">
            {words.search.placeholder}
          </label>
          <input
            key={q}
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={words.search.placeholder}
            maxLength={MAX_QUERY}
            enterKeyHint="search"
            className="min-h-12 w-full flex-1 rounded-control border border-field bg-surface px-4 text-base text-ink placeholder:text-faint focus:border-brand"
          />
          <button
            type="submit"
            className="inline-flex min-h-12 items-center gap-2 rounded-control bg-brand px-5 font-semibold text-surface hover:bg-brand-hover"
          >
            <Icon name="search" size={18} />
            {words.search.submit}
          </button>
        </Form>
      </PageTitle>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-live="polite">
        {q.length > 0 && q.length < MIN_QUERY && <p className="text-muted">{words.search.short}</p>}
        {results && results.data.length === 0 && (
          <p className="text-muted">{t(words.search.none, { q })}</p>
        )}
        {results && results.data.length > 0 && (
          <>
            <h2 className="mb-5 font-display text-lg font-semibold text-ink">
              {t(words.search.results, { q })}
            </h2>
            <ul className="grid max-w-3xl gap-4">
              {results.data.map((hit) => (
                <Hit key={`${hit.kind}-${hit.id}`} hit={hit} />
              ))}
            </ul>
            <Pagination
              page={results.meta.page}
              totalPages={results.meta.totalPages}
              hrefFor={(page) => `${sitePaths.search(locale, q)}${page > 1 ? `&page=${page}` : ''}`}
              label={words.search.pagination}
              previous={words.search.previous}
              next={words.search.next}
            />
          </>
        )}
      </div>
    </>
  );
}
