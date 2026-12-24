import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Paginated } from '@rawasi/shared';
import { useLookup, type LookupParams } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

interface ComboboxProps<T> {
  label: string;
  /** The chosen item's id, or null. */
  value: string | null;
  /** What the closed box shows for the chosen item. */
  valueLabel?: string;
  placeholder: string;
  searchPlaceholder: string;
  onChange: (item: T) => void;
  /** The API's lookup route: 15 a page, `search`, and the chosen id kept on page 1. */
  fetchPage: (params: LookupParams) => Promise<Paginated<T>>;
  getId: (item: T) => string;
  render: (item: T) => { primary: ReactNode; secondary?: ReactNode };
  error?: string;
  hint?: string;
  /** For a value that may be none: what choosing none is called, and what it does. */
  none?: { label: string; onPick: () => void };
  /** In a bar of filters: its label for screen readers only, its list over what is under it. */
  compact?: boolean;
  /** It cannot be opened yet, and why: «اختر المنطقة أولًا». */
  locked?: string;
}

/**
 * A searchable picker over a lookup route: it asks the server as you type, loads more as you
 * scroll, and answers to the arrow keys, Enter and Escape. One that depends on another choice is
 * `locked` until that is made.
 */
export function Combobox<T>(props: ComboboxProps<T>) {
  const id = useId();
  const [asked, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { compact = false, locked } = props;
  const open = asked && !locked;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const shown = locked ?? props.valueLabel;
  return (
    <div
      ref={root}
      className={`relative flex min-w-0 flex-col gap-1.5 ${compact ? 'max-w-full' : ''}`}
    >
      <span
        id={`${id}-label`}
        className={compact ? 'sr-only' : 'text-[13px] font-medium text-ink-2'}
      >
        {props.label}
      </span>
      <button
        ref={button}
        type="button"
        disabled={Boolean(locked)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 items-center justify-between gap-2 rounded-[10px] border bg-surface px-3 text-start disabled:cursor-not-allowed disabled:bg-sunken ${compact ? 'min-w-[150px] border-line-strong font-medium' : ''} ${props.error ? 'border-danger' : compact && props.value && !locked ? 'border-brand' : compact ? '' : 'border-field'}`}
      >
        <span
          id={`${id}-value`}
          className={`truncate ${locked ? 'font-normal text-faint' : shown ? 'text-ink' : compact ? 'text-ink-2' : 'text-faint'}`}
        >
          {shown ?? props.placeholder}
        </span>
        {!locked && <Icon name="down" size={16} className="shrink-0 text-faint" />}
      </button>
      {(props.error ?? props.hint) && (
        <span className={`text-[12.5px] ${props.error ? 'text-danger' : 'text-faint'}`}>
          {props.error ?? props.hint}
        </span>
      )}
      {open && <Options {...props} id={id} close={close} />}
    </div>
  );
}

/**
 * The open list. It is made anew each time it opens, so what it shows was asked for now: a list
 * inside another choice never shows what the last one held.
 */
function Options<T>(props: ComboboxProps<T> & { id: string; close: () => void }) {
  const { t } = useTranslation();
  const [tries, setTries] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={box}
      className={`flex flex-col gap-1 rounded-xl border border-field bg-surface p-2 shadow-lg ${props.compact ? 'absolute start-0 top-full z-20 mt-1.5 w-[260px] max-w-[calc(100vw-32px)]' : ''}`}
    >
      <Found
        key={tries}
        {...props}
        // Opened at the end of a form, its list would be under the edge.
        onRead={() => box.current?.scrollIntoView?.({ block: 'nearest' })}
        failed={
          <p className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 text-[13px] text-danger">
            <span role="alert">{t('common.listFailed')}</span>
            <button
              type="button"
              onClick={() => setTries((n) => n + 1)}
              className="min-h-9 rounded-lg px-2 font-semibold text-brand hover:bg-brand-wash"
            >
              {t('common.retry')}
            </button>
          </p>
        }
      />
    </div>
  );
}

function Found<T>({
  id,
  close,
  failed,
  onRead,
  none,
  ...props
}: ComboboxProps<T> & {
  id: string;
  close: () => void;
  failed: ReactNode;
  onRead: () => void;
}) {
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const lookup = useLookup<T>({
    fetchPage: props.fetchPage,
    getId: props.getId,
    includeIds: props.value ? [props.value] : undefined,
  });
  useEffect(() => search.current?.focus(), []);
  const read = lookup.items.length > 0;
  const seen = useRef(onRead);
  useEffect(() => {
    if (read) seen.current();
  }, [read]);

  const pick = (item: T) => {
    props.onChange(item);
    close();
  };
  const go = (to: number) => {
    const next = Math.max(0, Math.min(to, lookup.items.length - 1));
    setActive(next);
    list.current?.children[next]?.scrollIntoView?.({ block: 'nearest' });
    if (next >= lookup.items.length - 2) lookup.loadMore();
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      go(active + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      go(active - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = lookup.items[active];
      if (item) pick(item);
    } else if (e.key === 'Escape') {
      // Closes the list, not the dialog around it.
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  const listId = `${id}-list`;
  return (
    <>
      <input
        ref={search}
        type="search"
        role="combobox"
        aria-controls={listId}
        aria-expanded="true"
        aria-autocomplete="list"
        aria-activedescendant={lookup.items.length ? `${id}-opt-${active}` : undefined}
        aria-label={props.searchPlaceholder}
        placeholder={props.searchPlaceholder}
        value={lookup.search}
        onChange={(e) => {
          lookup.setSearch(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKey}
        className="min-h-10 rounded-lg border border-line bg-sunken px-2.5 text-ink outline-none focus:border-brand [&::-webkit-search-cancel-button]:hidden"
      />
      {none && props.value && (
        <button
          type="button"
          onClick={() => {
            none.onPick();
            close();
          }}
          className="flex min-h-11 items-center rounded-lg px-2.5 text-start text-muted hover:bg-sunken"
        >
          {none.label}
        </button>
      )}
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label={props.label}
        className="max-h-60 overflow-y-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) lookup.loadMore();
        }}
      >
        {lookup.items.map((item, i) => {
          const r = props.render(item);
          const itemId = props.getId(item);
          return (
            <li
              key={itemId}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={itemId === props.value}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(item)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 ${i === active ? 'bg-brand-wash' : ''}`}
            >
              <span>{r.primary}</span>
              {r.secondary && <span className="text-xs text-faint">{r.secondary}</span>}
            </li>
          );
        })}
      </ul>
      {lookup.loading ? (
        <p className="px-2.5 py-2 text-[13px] text-faint">{t('common.loading')}</p>
      ) : lookup.error ? (
        failed
      ) : (
        lookup.items.length === 0 && (
          <p className="px-2.5 py-2 text-[13px] text-faint">{t('common.noResults')}</p>
        )
      )}
    </>
  );
}
