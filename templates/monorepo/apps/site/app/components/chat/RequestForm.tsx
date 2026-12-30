// rawasi:feature marketing
import type { ConsentMode } from '@rawasi/marketing';
// rawasi:end marketing
import type { Locale } from '@rawasi/shared';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router';
// rawasi:feature marketing
import { sourceNow } from '../../lib/arrivals';
// rawasi:end marketing
import type { RequestProblem, RequestReply } from '../../lib/chat';
import { stringsFor, t } from '../../lib/i18n';
import { useSite } from '../../lib/site';
import { buttons, FIELD } from '../../lib/ui';

/** A name and a mobile, and nothing else: a message in the team's list, without leaving the page. */
export function RequestForm({
  // rawasi:feature marketing
  mode,
  // rawasi:end marketing
  locale,
  about,
  start,
  chat,
  onSent,
  onLater,
  children,
}: {
  // rawasi:feature marketing
  /** How the visitor is asked before they are measured: how long their advert is remembered. */
  mode: ConsentMode;
  // rawasi:end marketing
  locale: Locale;
  /** What it is about, in a line: read by the visitor, and by the team with it. */
  about?: string | null;
  start?: { name: string | null; phone: string | null } | null;
  /** The chat it is asked for in. */
  chat: { chatId?: string; token?: string };
  onSent: (id: string) => void;
  onLater?: () => void;
  /** Another way to reach a person, under it. */
  children?: ReactNode;
}) {
  const words = stringsFor(locale, useSite()).chat;
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const { pathname } = useLocation();
  // rawasi:feature marketing
  const { search } = useLocation();
  // rawasi:end marketing
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<RequestProblem | null>(null);

  const refuse = (why: RequestProblem) => {
    setProblem(why);
    if (why === 'name' || why === 'phone')
      form.current?.querySelector<HTMLInputElement>(`[name="${why}"]`)?.focus();
  };
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const typed = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    // Said at once: the API checks them all the same.
    if ((typed.name ?? '').trim().length < 2) return refuse('name');
    if ((typed.phone?.match(/[\d٠-٩]/g)?.length ?? 0) < 9) return refuse('phone');
    setSending(true);
    setProblem(null);
    // rawasi:feature marketing
    const source = JSON.stringify(sourceNow({ pathname, search }, mode));
    // rawasi:end marketing
    const reply = await fetch(`/chat/request?locale=${locale}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...typed,
        about: about ?? '',
        page: pathname,
        // rawasi:feature marketing
        source,
        // rawasi:end marketing
        ...chat,
      }),
    })
      .then((r) => r.json() as Promise<RequestReply>)
      .catch((): RequestReply => ({ problem: 'failed' }));
    setSending(false);
    if ('problem' in reply) return refuse(reply.problem);
    onSent(reply.id);
  }

  const wrong = {
    name: words.shortName,
    phone: words.wrongPhone,
    tooFast: words.tooFast,
    failed: words.failed,
  };
  const field = (name: 'name' | 'phone', more: object) => (
    <div>
      <label htmlFor={`${id}-${name}`} className="text-[15px] font-medium text-ink">
        {words[name]}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        defaultValue={start?.[name] ?? ''}
        required
        aria-invalid={problem === name || undefined}
        aria-describedby={problem === name ? `${id}-problem` : undefined}
        className={FIELD}
        {...more}
      />
      {problem === name && (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-danger">
          {wrong[name]}
        </p>
      )}
    </div>
  );
  return (
    <form
      ref={form}
      onSubmit={(e) => void send(e)}
      noValidate
      aria-labelledby={`${id}-title`}
      className="flex w-full flex-col gap-3 rounded-card border border-line-strong bg-surface p-4 text-start"
    >
      <div>
        <p id={`${id}-title`} className="font-display text-[17px] font-semibold text-ink">
          {words.requestTitle}
        </p>
        <p className="text-sm text-muted">{words.requestText}</p>
        {about && (
          <p dir="auto" className="mt-1.5 line-clamp-3 text-sm text-ink-2">
            {t(words.about, { about })}
          </p>
        )}
      </div>
      {field('name', { autoComplete: 'name', maxLength: 100, enterKeyHint: 'next' })}
      {field('phone', {
        type: 'tel',
        inputMode: 'tel',
        autoComplete: 'tel',
        maxLength: 30,
        dir: 'ltr',
        placeholder: '05xxxxxxxx',
        enterKeyHint: 'send',
      })}
      {/* Only robots fill it. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="sr-only"
      />
      {(problem === 'failed' || problem === 'tooFast') && (
        <p role="alert" className="text-sm text-danger">
          {wrong[problem]}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={sending} className={`${buttons.primary} flex-1 text-base!`}>
          {sending ? words.sending : words.ask}
        </button>
        {onLater && (
          <button
            type="button"
            onClick={onLater}
            className="min-h-12 px-3 font-semibold text-muted hover:text-ink"
          >
            {words.later}
          </button>
        )}
      </div>
      {children}
    </form>
  );
}
