import type { Site } from '@starter/api-types';
import type { Locale } from '@rawasi/shared';
import type { ConsentAnswer } from '@rawasi/marketing';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { answer, askAgain, mayChoose, onAskedAgain, useAnswer } from '../lib/consent';
import { stringsFor } from '../lib/i18n';
import { useSite } from '../lib/site';
import { ContentLink } from './ContentLink';

const BUTTON =
  'inline-flex min-h-11 items-center justify-center rounded-control border border-line-strong px-4 font-semibold text-ink hover:border-brand hover:text-brand';

/**
 * Asks the visitor before anything measures them, or tells them it does, as the staff chose. It
 * stands at the foot of the page and stops nothing on it; a yes and a no weigh the same. Drawn once
 * the page's script knows there is no answer yet, since a kept page is the same for everyone.
 */
export function ConsentBar({ tracking, locale }: { tracking: Site['tracking']; locale: Locale }) {
  const words = stringsFor(locale, useSite()).consent;
  const said = useAnswer();
  const { pathname } = useLocation();
  const [again, setAgain] = useState(false);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => onAskedAgain(() => setAgain(true)), []);
  const open = mayChoose(tracking, pathname) && (said === null || again);

  // On a phone the button that opens a chat stands above the bar, however many lines it takes.
  useEffect(() => {
    const box = bar.current;
    if (!open || !box) return;
    const { style } = document.documentElement;
    const lift = () =>
      style.setProperty(
        '--consent-bar',
        window.matchMedia('(max-width: 639px)').matches ? `${box.offsetHeight}px` : '0px',
      );
    lift();
    window.addEventListener('resize', lift);
    return () => {
      window.removeEventListener('resize', lift);
      style.removeProperty('--consent-bar');
    };
  }, [open]);
  // Asked for from the footer: the keyboard follows it here.
  useEffect(() => {
    if (again) bar.current?.focus();
  }, [again]);

  if (!open) return null;
  const { mode, text, link } = tracking.consent;
  const asks = mode === 'ask';
  const say = (a: ConsentAnswer) => {
    setAgain(false);
    answer(a);
  };
  return (
    <section
      ref={bar}
      tabIndex={-1}
      aria-label={words.label}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface px-5 py-4 shadow-[0_-12px_32px_-20px_rgb(0_0_0/0.45)] focus:outline-none sm:inset-x-auto sm:start-6 sm:bottom-6 sm:max-w-md sm:rounded-card sm:border sm:p-5 print:hidden"
    >
      <p className="text-[15px] leading-relaxed text-ink-2">
        {text ?? words[asks ? 'ask' : 'notice']}{' '}
        {link && (
          <ContentLink href={link} className="font-semibold text-brand underline">
            {words.more}
          </ContentLink>
        )}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => say('granted')} className={BUTTON}>
          {asks ? words.accept : words.ok}
        </button>
        <button type="button" onClick={() => say('denied')} className={BUTTON}>
          {asks ? words.refuse : words.stop}
        </button>
      </div>
    </section>
  );
}

/** In the footer: the way back to that choice, where there is one. */
export function ConsentLink({ tracking, locale }: { tracking: Site['tracking']; locale: Locale }) {
  // Known by the page's script alone: without it there is nothing to choose, nor to press.
  const said = useAnswer();
  const { pathname } = useLocation();
  const site = useSite();
  if (said === undefined || !mayChoose(tracking, pathname)) return null;
  return (
    <button
      type="button"
      onClick={askAgain}
      className="cursor-pointer hover:text-brand hover:underline"
    >
      {stringsFor(locale, site).consent.settings}
    </button>
  );
}
