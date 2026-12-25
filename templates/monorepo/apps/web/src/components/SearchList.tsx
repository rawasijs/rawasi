import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Paginated } from '@rawasi/shared';
import { useLookup, type LookupParams } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

export interface SearchListProps<T> {
  /** Where its parts are named from. */
  id: string;
  label: string;
  /** The chosen item's id, or null. */
  value: string | null;
  searchPlaceholder: string;
  /** The API's lookup route: 15 a page, `search`, and the chosen id kept on page 1. */
  fetchPage: (params: LookupParams) => Promise<Paginated<T>>;
  getId: (item: T) => string;
  render: (item: T) => { primary: ReactNode; secondary?: ReactNode };
  /** For a value that may be none: what choosing none is called, and what it does. */
  none?: { label: string; onPick: () => void };
  /**
   * For a value that may be a new one (a campaign's name): what is typed is offered under what was
   * found, unless one of those is it.
   */
  create?: {
    label: (text: string) => string;
    /** Whether one that was found is what is typed. */
    is: (item: T, text: string) => boolean;
    onPick: (text: string) => void;
  };
  onPick: (item: T) => void;
  onEscape?: () => void;
  /** Its first rows are in sight. */
  onRead?: () => void;
  /** The list's height, where it is not a dropdown's. */
  className?: string;
}

/**
 * A search box and what it finds in a lookup route: it asks the server as you type, loads more as
 * you scroll, and answers to the arrow keys, Enter and Escape. It is made anew each time it opens,
 * so what it shows was asked for now: a list inside another choice never shows what the last held.
 */
export function SearchList<T>(props: SearchListProps<T>) {
  const { t } = useTranslation();
  const [tries, setTries] = useState(0);
  return (
    <Found
      key={tries}
      {...props}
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
  );
}

function Found<T>({
  id,
  label,
  value,
  searchPlaceholder,
  fetchPage,
  getId,
  render,
  none,
  create,
  onPick,
  onEscape,
  onRead,
  className = 'max-h-60',
  failed,
}: SearchListProps<T> & { failed: ReactNode }) {
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const lookup = useLookup<T>({ fetchPage, getId, includeIds: value ? [value] : undefined });
  useEffect(() => search.current?.focus(), []);
  const read = lookup.items.length > 0;
  const seen = useRef(onRead);
  useEffect(() => {
    if (read) seen.current?.();
  }, [read]);

  const typed = lookup.search.trim();
  const fresh =
    typed && lookup.settled && !lookup.items.some((item) => create?.is(item, typed))
      ? create
      : undefined;
  const rows = lookup.items.length + (fresh ? 1 : 0);

  const go = (to: number) => {
    const next = Math.max(0, Math.min(to, rows - 1));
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
      // Pressed before the answer is here, it would choose from the search before this one.
      if (!lookup.settled) return;
      const item = lookup.items[active];
      if (item) onPick(item);
      else fresh?.onPick(typed);
    } else if (e.key === 'Escape' && onEscape) {
      // Closes the list, not the dialog around it.
      e.preventDefault();
      e.stopPropagation();
      onEscape();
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
        aria-activedescendant={rows ? `${id}-opt-${active}` : undefined}
        aria-label={searchPlaceholder}
        placeholder={searchPlaceholder}
        value={lookup.search}
        onChange={(e) => {
          lookup.setSearch(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKey}
        className="min-h-10 rounded-lg border border-line bg-sunken px-2.5 text-ink outline-none focus:border-brand [&::-webkit-search-cancel-button]:hidden"
      />
      {none && value && (
        <button
          type="button"
          onClick={none.onPick}
          className="flex min-h-11 items-center rounded-lg px-2.5 text-start text-muted hover:bg-sunken"
        >
          {none.label}
        </button>
      )}
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label={label}
        className={`overflow-y-auto ${className}`}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) lookup.loadMore();
        }}
      >
        {lookup.items.map((item, i) => {
          const r = render(item);
          const itemId = getId(item);
          return (
            <li
              key={itemId}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={itemId === value}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => onPick(item)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 ${i === active ? 'bg-brand-wash' : ''}`}
            >
              <span className="min-w-0">{r.primary}</span>
              {r.secondary && <span className="shrink-0 text-xs text-faint">{r.secondary}</span>}
            </li>
          );
        })}
        {fresh && (
          <li
            id={`${id}-opt-${lookup.items.length}`}
            role="option"
            aria-selected={false}
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(lookup.items.length)}
            onClick={() => fresh.onPick(typed)}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2.5 font-medium text-brand ${active === lookup.items.length ? 'bg-brand-wash' : ''}`}
          >
            <Icon name="plus" size={16} className="shrink-0" />
            <span className="min-w-0 break-words">{fresh.label(typed)}</span>
          </li>
        )}
      </ul>
      {lookup.loading ? (
        <p className="px-2.5 py-2 text-[13px] text-faint">{t('common.loading')}</p>
      ) : lookup.error ? (
        failed
      ) : (
        rows === 0 && <p className="px-2.5 py-2 text-[13px] text-faint">{t('common.noResults')}</p>
      )}
    </>
  );
}
