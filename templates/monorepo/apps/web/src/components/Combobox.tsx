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
}

/**
 * A searchable picker over a lookup route: it asks the server as you type, loads more as you
 * scroll, and answers to the arrow keys, Enter and Escape.
 */
export function Combobox<T>(props: ComboboxProps<T>) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const lookup = useLookup<T>({
    fetchPage: props.fetchPage,
    getId: props.getId,
    includeIds: props.value ? [props.value] : undefined,
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const away = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const pick = (item: T) => {
    props.onChange(item);
    setOpen(false);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, lookup.items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = lookup.items[active];
      if (item) pick(item);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const listId = `${id}-list`;
  return (
    <div ref={root} className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-[13px] font-medium text-ink-2">
        {props.label}
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 items-center justify-between gap-2 rounded-[10px] border bg-surface px-3 text-start ${props.error ? 'border-danger' : 'border-field'}`}
      >
        <span id={`${id}-value`} className={props.valueLabel ? 'text-ink' : 'text-faint'}>
          {props.valueLabel ?? props.placeholder}
        </span>
        <Icon name="down" size={16} className="text-faint" />
      </button>
      {props.error && <span className="text-[12.5px] text-danger">{props.error}</span>}
      {open && (
        <div className="flex flex-col gap-1 rounded-xl border border-field bg-surface p-2 shadow-lg">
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
            className="min-h-10 rounded-lg border border-line bg-sunken px-2.5 text-ink outline-none focus:border-brand"
          />
          <ul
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
          {lookup.loading && (
            <p className="px-2.5 py-2 text-[13px] text-faint">{t('common.loading')}</p>
          )}
          {!lookup.loading && lookup.items.length === 0 && (
            <p className="px-2.5 py-2 text-[13px] text-faint">{t('common.noResults')}</p>
          )}
        </div>
      )}
    </div>
  );
}
