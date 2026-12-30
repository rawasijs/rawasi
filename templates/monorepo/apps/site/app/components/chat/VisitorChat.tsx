import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ChatConfig, ChatStatus, Site } from '@starter/api-types';
import type { Locale } from '@rawasi/shared';
import { useLocation } from 'react-router';
import { stringsFor } from '../../lib/i18n';
import { useSite } from '../../lib/site';
import { isPhone } from '../../lib/overlay';
import { isStaffPage } from '../../lib/options';
import { isRobot } from '../../lib/visits';
import { Icon } from '../Icon';

const ChatPanel = lazy(() => import('./ChatPanel').then((m) => ({ default: m.ChatPanel })));

/** When the page is quiet, and when it did not answer: asked again, a few times. */
const QUIET_MS = 800;
const AGAIN_MS = 6_000;
const MOST_TRIES = 4;
/** The chat as the team set it, asked for once the page is quiet; none while it is off. */
function useChat(locale: Locale, hidden: boolean): ChatConfig | null {
  const [found, setFound] = useState<{ locale: Locale; chat: ChatConfig | null } | null>(null);
  const [tries, setTries] = useState(0);
  const known = found?.locale === locale;
  useEffect(() => {
    if (hidden || known || isRobot(navigator.userAgent)) return;
    const stop = new AbortController();
    let again: ReturnType<typeof setTimeout> | undefined;
    const wait = setTimeout(
      () => {
        void fetch(`/chat/live?locale=${locale}`, { signal: stop.signal })
          .then((r) => (r.ok ? (r.json() as Promise<ChatStatus>) : Promise.reject(new Error())))
          .then(({ chat }) => setFound({ locale, chat }))
          .catch(() => {
            // A phone on a poor network: without this it would have none until the next visit.
            if (!stop.signal.aborted && tries < MOST_TRIES)
              again = setTimeout(() => setTries(tries + 1), AGAIN_MS);
          });
      },
      tries === 0 ? QUIET_MS : 0,
    );
    return () => {
      clearTimeout(wait);
      clearTimeout(again);
      stop.abort();
    };
  }, [hidden, known, locale, tries]);
  return known ? found.chat : null;
}

/**
 * The site's assistant, while the staff have it on: its button at the foot of every page's screen,
 * over WhatsApp's where that one is shown, and over the consent bar on a phone. The page is drawn
 * without it and asks for it once it is quiet, so a page a CDN keeps is the same with it and without.
 */
export function VisitorChat({
  tracking,
  locale,
  over,
}: {
  tracking: Site['tracking'];
  locale: Locale;
  /** The WhatsApp button stands under it. */
  over: boolean;
}) {
  const words = stringsFor(locale, useSite()).chat;
  const { pathname } = useLocation();
  const hidden = isStaffPage(pathname);
  const chat = useChat(locale, hidden);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  // A link followed from the chat on a phone: the page it leads to is under it, so it steps aside.
  const at = useRef(pathname);
  useEffect(() => {
    if (at.current !== pathname && isPhone()) setOpen(false);
    at.current = pathname;
  }, [pathname]);

  const close = useCallback(() => {
    setOpen(false);
    // The keyboard goes on from where the chat was opened.
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }, []);

  if (!chat || hidden) return null;
  if (open)
    return (
      <Suspense fallback={null}>
        <ChatPanel chat={chat} tracking={tracking} locale={locale} onClose={close} />
      </Suspense>
    );
  return (
    <button
      ref={button}
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      className={`fixed end-4 z-40 flex min-h-13 min-w-13 items-center justify-center gap-2.5 rounded-full border border-line-strong bg-surface px-3.5 font-semibold text-brand shadow-lg transition-colors hover:border-brand sm:end-6 sm:px-5 print:hidden ${over ? 'bottom-[calc(5rem+var(--consent-bar,0px))] sm:bottom-[5.5rem]' : 'bottom-[calc(1rem+var(--consent-bar,0px))] sm:bottom-6'}`}
    >
      <Icon name="message" size={24} />
      <span className="max-sm:sr-only">{words.open}</span>
    </button>
  );
}
