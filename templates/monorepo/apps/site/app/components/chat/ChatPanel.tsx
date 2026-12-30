import { useEffect, useId, useRef, useState } from 'react';
import type { ChatConfig, Site } from '@starter/api-types';
import type { Locale } from '@rawasi/shared';
import { useLocation } from 'react-router';
import {
  MAX_QUESTION,
  NOTHING_SAID,
  rememberChat,
  rememberedChat,
  type ChatProblem,
  type ChatReply,
  type Kept,
  type Said,
} from '../../lib/chat';
import { whatsappHref } from '@rawasi/cms';
import { stringsFor, type SiteStrings } from '../../lib/i18n';
import { useSite } from '../../lib/site';
import { useTell } from '../../lib/moments';
import { isPhone, usePageHeld, useSeen } from '../../lib/overlay';
import { ContentLink } from '../ContentLink';
import { Icon } from '../Icon';
import { Answer } from './Answer';
import { RequestForm } from './RequestForm';

/**
 * The chat, open: the whole screen on a phone, with the page behind it held still; a card over the
 * page's corner elsewhere, and the page goes on beside it. What was said stays for the tab, on every
 * page of the site. A name and a mobile are left in it: nothing opens elsewhere.
 */
export function ChatPanel({
  chat,
  tracking,
  locale,
  onClose,
}: {
  chat: ChatConfig;
  /** How the visitor is measured, and the page that says so. */
  tracking: Site['tracking'];
  locale: Locale;
  onClose: () => void;
}) {
  const words = stringsFor(locale, useSite()).chat;
  const { pathname } = useLocation();
  const privacy = tracking.consent.link;
  const title = useId();
  const [kept, setKept] = useState<Kept>(rememberedChat);
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<ChatProblem | null>(null);
  /** The visitor asked to be called, without the assistant's word. */
  const [calling, setCalling] = useState(false);
  const [phone] = useState(isPhone);
  const box = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  usePageHeld(box, phone);
  useSeen(box);
  // Once a mobile was left: the platforms count it by the message's number, as the API tells them.
  useTell(kept.sent ? 'lead' : null, kept.sent ? { id: kept.sent } : {});

  useEffect(() => {
    const el = box.current;
    if (el && !el.open) {
      // On a phone the page behind it is out of reach; the phone's own back closes it.
      if (phone) el.showModal?.();
      else el.show?.();
    }
    // A phone's keyboard comes when the visitor asks for it, not over what they came to read.
    if (!phone) input.current?.focus({ preventScroll: true });
  }, [phone]);
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    // A long answer is read from its beginning: its question stays in sight over it. The form, and
    // what is said once it was sent, are at the end.
    const last = el.querySelector<HTMLElement>('[data-last]');
    const down = calling || kept.sent ? el.scrollHeight : last ? last.offsetTop - 12 : 0;
    el.scrollTo?.({ top: down, behavior: 'smooth' });
  }, [kept.said.length, kept.sent, asking, problem, calling]);
  useEffect(() => {
    // The dialog does this by itself where it covers the page.
    if (phone) return;
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose, phone]);

  const keep = (next: Kept) => {
    setKept(next);
    rememberChat(next);
  };

  async function send(question: string, from: Kept) {
    setAsking(true);
    setProblem(null);
    const { chatId, token } = from;
    const reply = await fetch(`/chat/live?locale=${locale}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: question, page: pathname, chatId, token }),
    })
      .then((r) => r.json() as Promise<ChatReply>)
      .catch((): ChatReply => ({ problem: 'failed' }));
    setAsking(false);
    if ('problem' in reply) return setProblem(reply.problem);
    const { chatId: id, token: key, left, ...answer } = reply.answer;
    const said: Said[] = [...from.said, { who: 'assistant', ...answer }];
    keep({ ...from, chatId: id, token: key, left, said });
  }

  function ask(question: string) {
    const said = question.trim();
    if (!said || asking || over) return;
    const next: Kept = { ...kept, said: [...kept.said, { who: 'visitor', text: said }] };
    keep(next);
    setDraft('');
    setCalling(false);
    void send(said, next);
  }

  const last = kept.said.at(-1);
  const over = kept.left === 0 || problem === 'enough';
  /** It cannot help further: a person can. */
  const stuck = over || problem === 'off' || problem === 'failed';
  const mayCall = !kept.sent;
  /** What the form starts with: what the assistant understood, if it was it that asked. */
  const asked = last?.contact ?? null;
  const form = mayCall && !asking && (calling || stuck || asked !== null);
  const saying = problem ?? (over ? 'enough' : null);
  const lastAsked = kept.said.map((m) => m.who).lastIndexOf('visitor');

  function sent(id: string) {
    setCalling(false);
    const said = kept.said.map((m) => ({ ...m, contact: null }));
    keep({
      ...kept,
      sent: id,
      said: [...said, { who: 'assistant', text: chat.thanks, isThanks: true }],
    });
  }
  function later() {
    setCalling(false);
    if (last?.contact)
      keep({ ...kept, said: [...kept.said.slice(0, -1), { ...last, contact: null }] });
  }

  return (
    <dialog
      ref={box}
      // Where a browser has no dialogs, it is simply there.
      open={typeof HTMLDialogElement.prototype.show !== 'function' || undefined}
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Over the consent bar too, which would stand on the box to write in on a phone.
      className="fixed inset-0 z-[60] m-0 h-dvh max-h-none w-full max-w-none flex-col border-0 bg-ground p-0 text-start text-ink outline-none open:flex max-sm:top-(--seen-top,0px) max-sm:bottom-auto max-sm:h-(--seen,100dvh) sm:inset-auto sm:bottom-6 sm:h-[min(660px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-card sm:border sm:border-line-strong sm:shadow-2xl sm:end-6 print:hidden"
    >
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5">
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={title} className="truncate font-semibold text-ink">
            {chat.name}
          </h2>
          <p className="text-xs leading-snug text-muted">
            {words.note}{' '}
            {privacy && (
              <ContentLink href={privacy} className="font-semibold text-brand underline">
                {words.privacy}
              </ContentLink>
            )}
          </p>
        </div>
        {kept.said.length > 0 && (
          <button
            type="button"
            onClick={() => {
              keep(NOTHING_SAID);
              setProblem(null);
              setCalling(false);
              if (!phone) input.current?.focus();
            }}
            disabled={asking}
            aria-label={words.again}
            title={words.again}
            className="inline-flex size-11 items-center justify-center rounded-control text-muted hover:text-brand"
          >
            <Icon name="undo" size={20} />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={words.close}
          title={words.close}
          className="inline-flex size-11 items-center justify-center rounded-control bg-sunken text-ink hover:text-brand"
        >
          <Icon name="close" size={22} />
        </button>
      </header>

      <div
        ref={log}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
      >
        <div role="log" aria-live="polite" className="flex flex-col gap-3">
          <Bubble said={{ who: 'assistant', text: chat.greeting }} words={words} />
          {kept.said.map((m, i) => (
            // The question last asked: the reading starts there.
            <div key={i} data-last={i === lastAsked || undefined} className="flex flex-col gap-2.5">
              <Bubble said={m} words={words} />
              {m.handover && i === kept.said.length - 1 && !form && !stuck && chat.whatsapp && (
                <Whatsapp number={chat.whatsapp} label={words.whatsapp} />
              )}
            </div>
          ))}
          {asking && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <span aria-hidden="true" className="flex gap-1">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    className="size-1.5 animate-bounce rounded-full bg-brand motion-reduce:animate-none"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </span>
              {words.thinking}
            </p>
          )}
          {saying && !asking && (
            <p role="alert" className="text-sm text-muted">
              {words[saying]}
            </p>
          )}
        </div>
        {!asking && (problem === 'failed' || problem === 'tooFast') && last?.who === 'visitor' && (
          <button
            type="button"
            onClick={() => void send(last.text, kept)}
            className="mt-2 min-h-11 font-semibold text-brand hover:underline"
          >
            {words.retry}
          </button>
        )}
        {form && (
          <div className="mt-3">
            <RequestForm
              // What the assistant understood since is what it starts with.
              key={kept.said.length}
              // rawasi:feature marketing
              mode={tracking.consent.mode}
              // rawasi:end marketing
              locale={locale}
              about={asked?.about}
              start={asked}
              chat={{ chatId: kept.chatId, token: kept.token }}
              onSent={sent}
              onLater={stuck ? undefined : later}
            >
              {chat.whatsapp && <Whatsapp number={chat.whatsapp} label={words.whatsapp} />}
            </RequestForm>
          </div>
        )}
        {!asking && stuck && !form && chat.whatsapp && (
          <div className="mt-2">
            <Whatsapp number={chat.whatsapp} label={words.whatsapp} />
          </div>
        )}
        {!asking && !form && !stuck && (
          <Offers
            label={words.replies}
            questions={kept.said.length === 0 ? chat.suggestions : (last?.replies ?? [])}
            onAsk={ask}
          />
        )}
      </div>

      <div className="border-t border-line bg-surface px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
        {mayCall && !form && (
          <button
            type="button"
            onClick={() => setCalling(true)}
            className="mb-2 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line-strong bg-ground px-3.5 text-sm font-semibold text-ink-2 hover:border-brand hover:text-brand"
          >
            <Icon name="phone" size={16} className="text-brand" />
            {words.call}
          </button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(draft);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            ref={input}
            rows={1}
            value={draft}
            maxLength={MAX_QUESTION}
            disabled={over}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends; with Shift, or while a word is still being composed, it is a new line.
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              ask(draft);
            }}
            enterKeyHint="send"
            aria-label={words.placeholder}
            placeholder={words.placeholder}
            // Sixteen pixels at least: an iPhone zooms the page into a smaller one.
            className="field-sizing-content max-h-32 min-h-12 flex-1 resize-none overscroll-contain rounded-control border border-field bg-ground px-3.5 py-3 text-base leading-snug text-ink placeholder:text-faint focus:border-brand disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!draft.trim() || asking || over}
            aria-label={words.send}
            title={words.send}
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-control bg-accent-fill text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            <Icon name="up" size={20} />
          </button>
        </form>
      </div>
    </dialog>
  );
}

/** Questions to press instead of typing. */
function Offers({
  label,
  questions,
  onAsk,
}: {
  label: string;
  questions: readonly string[];
  onAsk: (question: string) => void;
}) {
  if (questions.length === 0) return null;
  return (
    <ul aria-label={label} className="mt-4 flex flex-col items-start gap-2">
      {questions.map((q) => (
        <li key={q}>
          <button
            type="button"
            onClick={() => onAsk(q)}
            className="min-h-11 rounded-card border border-line-strong bg-surface px-4 py-2 text-start text-[15px] leading-snug font-medium text-brand hover:border-brand"
          >
            {q}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Bubble({ said, words }: { said: Said; words: SiteStrings['chat'] }) {
  if (said.who === 'visitor')
    return (
      <p
        dir="auto"
        className="ms-10 self-end rounded-card bg-accent-fill px-3.5 py-2.5 break-words whitespace-pre-wrap text-on-accent"
      >
        {said.text}
      </p>
    );
  if (said.isThanks)
    return (
      <div className="flex items-start gap-3 rounded-card border border-line-strong bg-brand-soft p-4">
        <Icon name="check" size={22} className="mt-0.5 shrink-0 text-brand" />
        <div className="min-w-0">
          <p className="font-semibold text-ink">{words.sent}</p>
          <p className="whitespace-pre-line text-ink-2">{said.text}</p>
        </div>
      </div>
    );
  return (
    <div className="me-6 max-w-full min-w-0 self-start rounded-card border border-line bg-surface px-3.5 py-2.5 text-ink">
      <Answer text={said.text} />
    </div>
  );
}

/** A press on it is counted like the page's other WhatsApp links (`useContactPress`). */
function Whatsapp({ number, label }: { number: string; label: string }) {
  return (
    <a
      href={whatsappHref(number)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center justify-center gap-2 self-start text-[15px] font-semibold text-brand hover:underline"
    >
      <Icon name="whatsapp" size={18} />
      {label}
    </a>
  );
}
