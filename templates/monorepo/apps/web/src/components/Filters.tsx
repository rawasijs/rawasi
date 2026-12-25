import { useEffect, useState } from 'react';
import { useDebouncedValue } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { whole } from '@starter/shared';
import { Icon } from './Icon';

/** Pills that switch a list's filter; the chosen one is pressed. */
export function FilterTabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      // One line on a phone, moved by a finger; as many as it needs elsewhere.
      className="-mx-4 flex max-w-[100vw] gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-10 shrink-0 rounded-full border px-3.5 font-semibold ${on ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** One of a list's states. */
export interface Tile {
  value: string;
  label: string;
  /** How many are in it: left out while they are counted, null where a number says nothing. */
  count?: number | null;
  /** What in it cannot wait, in words: «منها 2 متأخرة». */
  alert?: string;
}

/** A list's states side by side, how many are in each: the one looked at is pressed. */
export function FilterTiles({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  /** None of them while the list shows them all. */
  value: string | undefined;
  options: readonly Tile[];
  onChange: (value: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[84px] flex-col items-start justify-between gap-1.5 rounded-2xl border px-4 py-3 text-start ${on ? 'border-brand bg-brand-wash' : 'border-line bg-surface hover:border-brand-muted'}`}
          >
            <span className={`text-[13.5px] font-semibold ${on ? 'text-brand' : 'text-muted'}`}>
              {o.label}
            </span>{' '}
            <span className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              {o.count === null ? (
                <Icon name="check" className="text-faint" />
              ) : (
                <span
                  aria-hidden={o.count === undefined}
                  className="num font-display text-[26px] leading-none font-semibold text-ink"
                >
                  {o.count === undefined ? '…' : whole(o.count)}
                </span>
              )}{' '}
              {o.alert && (
                <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-danger">
                  <Icon name="alert" size={14} />
                  {o.alert}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A search box that asks the server as you type (300 ms after the last key). */
export function SearchBox({
  value,
  onSearch,
  placeholder,
  className = '',
}: {
  value: string;
  onSearch: (search: string) => void;
  placeholder: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const debounced = useDebouncedValue(text, 300);
  useEffect(() => {
    if (debounced !== value) onSearch(debounced);
    // Only the typed text drives the search; the URL value only seeds it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return (
    <label
      className={`flex min-h-11 min-w-[min(100%,260px)] flex-[1_1_auto] items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-3 text-faint ${className}`}
    >
      <Icon name="search" size={18} />
      <span className="sr-only">{t('common.search')}</span>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-faint"
      />
    </label>
  );
}
