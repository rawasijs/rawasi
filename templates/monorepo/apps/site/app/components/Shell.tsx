import { telHref } from '@rawasi/cms';
import type { Block, PublicPage } from '@starter/api-types';
import type { ReactNode } from 'react';
import { useLocation, useMatches } from 'react-router';
import { stringsFor } from '../lib/i18n';
import { isClosed, whatsappChat } from '../lib/options';
import { SiteDetails, type RootData } from '../lib/site';
import { MadeOn } from '../lib/today';
import { Bar } from './Bar';
import { Closed } from './Closed';
// rawasi:feature visitor-chat
import { VisitorChat } from './chat/VisitorChat';
// rawasi:end visitor-chat
import { ConsentBar } from './Consent';
import { Footer } from './Footer';
import { Header } from './Header';
import { Icon } from './Icon';
import { opensOnFilm } from './sections/kinds';
import { useStudio } from './useStudio';

/** The page on screen, from whichever route drew it: its body, and what stands around it. */
function usePage(): { blocks: readonly Block[]; frame: PublicPage['frame'] } {
  const studio = useStudio();
  const matches = useMatches();
  type Entry = Partial<Pick<PublicPage, 'blocks' | 'frame'>> | null;
  const data = matches.at(-1)?.loaderData as
    { page?: Entry; home?: { page?: Entry }; preview?: { page?: Entry } | null } | undefined;
  const page = studio ? studio.draft : (data?.page ?? data?.home?.page ?? data?.preview?.page);
  return { blocks: page?.blocks ?? [], frame: page?.frame ?? 'site' };
}

/** A page of its own purpose (an offer): whose it is and the number to call, nothing that leads away. */
function LogoBar({ data: { site, locale }, film }: { data: RootData; film: boolean }) {
  return (
    <Bar site={site} locale={locale} film={film}>
      {site.phone && (
        <a
          href={telHref(site.phone)}
          className="ms-auto inline-flex min-h-11 items-center gap-2 rounded-control px-3 font-semibold text-ink hover:bg-sunken"
        >
          <Icon name="phone" size={18} />
          <span className="sr-only">{stringsFor(locale, site).contact.phone}</span>
          <bdi dir="ltr">{site.phone}</bdi>
        </a>
      )}
    </Bar>
  );
}

/** The button that stays on screen and opens a chat, as the staff worded it. */
function ChatButton({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed end-4 bottom-[calc(1rem+var(--consent-bar,0px))] z-40 flex min-h-13 min-w-13 items-center justify-center gap-2.5 rounded-full border border-white/25 bg-accent-fill px-3.5 font-semibold text-on-accent shadow-lg transition-opacity hover:opacity-90 sm:end-6 sm:bottom-6 sm:px-5 print:hidden"
    >
      <Icon name="whatsapp" size={24} />
      <span className="max-sm:sr-only">{label}</span>
    </a>
  );
}

/**
 * What stands around every page: the skip link, what the visitor is asked before they are measured,
 * the header, the page itself (`#main`), the footer and the WhatsApp button. A page may keep only the logo and the rights line (`minimal`), or stand
 * alone (`none`). While the staff have closed the site, its sign takes the place of it all.
 */
export function Shell({ data, children }: { data: RootData; children: ReactNode }) {
  const { site, locale, today } = data;
  const { blocks, frame } = usePage();
  const studio = useStudio();
  const { pathname } = useLocation();
  const words = stringsFor(locale, site);
  const film = opensOnFilm(blocks);
  const chat = whatsappChat(site);
  if (isClosed(site.options, pathname)) return <Closed site={site} locale={locale} />;
  return (
    <SiteDetails value={site}>
      <div className="flex min-h-dvh flex-col">
        {frame !== 'none' && (
          <a
            href="#main"
            className="sr-only z-50 rounded-control bg-brand px-4 py-3 font-semibold text-surface focus:not-sr-only focus:fixed focus:start-4 focus:top-3"
          >
            {words.nav.skip}
          </a>
        )}
        <ConsentBar tracking={site.tracking} locale={locale} />
        {frame === 'site' && <Header site={site} locale={locale} film={film} />}
        {frame === 'minimal' && <LogoBar data={data} film={film} />}
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          <MadeOn value={today}>{children}</MadeOn>
        </main>
        {frame !== 'none' && (
          <Footer site={site} locale={locale} year={today.slice(0, 4)} bare={frame === 'minimal'} />
        )}
        {chat && !studio && (
          <ChatButton href={chat.href} label={chat.label ?? words.whatsappButton} />
        )}
        {/* rawasi:feature visitor-chat */}
        <VisitorChat tracking={site.tracking} locale={locale} over={chat !== null} />
        {/* rawasi:end visitor-chat */}
      </div>
    </SiteDetails>
  );
}
