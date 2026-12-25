import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';
import { SearchList, type SearchListProps } from './SearchList';

interface ComboboxProps<T> extends Omit<SearchListProps<T>, 'id' | 'onPick' | 'onEscape'> {
  /** What the closed box shows for the chosen item. */
  valueLabel?: string;
  placeholder: string;
  onChange: (item: T) => void;
  error?: string;
  hint?: string;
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
  const list = useRef<HTMLDivElement>(null);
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
      {open && (
        <div
          ref={list}
          className={`flex flex-col gap-1 rounded-xl border border-field bg-surface p-2 shadow-lg ${compact ? 'absolute start-0 top-full z-20 mt-1.5 w-[260px] max-w-[calc(100vw-32px)]' : ''}`}
        >
          <SearchList
            {...props}
            id={id}
            none={
              props.none && {
                ...props.none,
                onPick: () => {
                  props.none!.onPick();
                  close();
                },
              }
            }
            create={
              props.create && {
                ...props.create,
                onPick: (text) => {
                  props.create!.onPick(text);
                  close();
                },
              }
            }
            onPick={(item) => {
              props.onChange(item);
              close();
            }}
            onEscape={close}
            // Opened at the end of a form, its list would be under the edge.
            onRead={() => list.current?.scrollIntoView?.({ block: 'nearest' })}
          />
        </div>
      )}
    </div>
  );
}
