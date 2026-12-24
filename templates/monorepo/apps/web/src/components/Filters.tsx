import { useEffect, useState } from 'react';
import { useDebouncedValue } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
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
