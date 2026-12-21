import type { ReactNode } from 'react';
import { useMatches } from 'react-router';
import type { Block } from '@starter/api-types';
import { stringsFor } from '../lib/i18n';
import type { RootData } from '../lib/site';
import { Footer } from './Footer';
import { Header } from './Header';
import { opensOnFilm } from './sections/kinds';
import { useStudio } from './useStudio';

/** The body the page on screen has, from whichever route drew it. */
function useBody(): readonly Block[] {
  const studio = useStudio();
  const matches = useMatches();
  if (studio) return studio.draft?.blocks ?? [];
  const data = matches.at(-1)?.loaderData as
    { page?: { blocks?: Block[] }; home?: { page?: { blocks?: Block[] } | null } } | undefined;
  return data?.page?.blocks ?? data?.home?.page?.blocks ?? [];
}

/** Every page's frame: the skip link, the header, the page itself (`#main`), the footer. */
export function Shell({ data, children }: { data: RootData; children: ReactNode }) {
  const words = stringsFor(data.locale);
  const film = opensOnFilm(useBody());
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-brand px-4 py-3 font-semibold text-surface focus:not-sr-only focus:fixed focus:start-4 focus:top-3"
      >
        {words.nav.skip}
      </a>
      <Header site={data.site} locale={data.locale} film={film} />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer site={data.site} locale={data.locale} year={data.year} />
    </div>
  );
}
