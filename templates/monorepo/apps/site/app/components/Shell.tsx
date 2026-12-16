import type { ReactNode } from 'react';
import { stringsFor } from '../lib/i18n';
import type { RootData } from '../lib/site';
import { Footer } from './Footer';
import { Header } from './Header';

/** Every page's frame: the skip link, the header, the page itself (`#main`), the footer. */
export function Shell({ data, children }: { data: RootData; children: ReactNode }) {
  const words = stringsFor(data.locale);
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-[10px] bg-brand px-4 py-3 font-semibold text-surface focus:not-sr-only focus:fixed focus:start-4 focus:top-3"
      >
        {words.nav.skip}
      </a>
      <Header site={data.site} locale={data.locale} />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer site={data.site} locale={data.locale} year={data.year} />
    </div>
  );
}
