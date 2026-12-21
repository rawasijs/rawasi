import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/Icon';

/** A few choices side by side, one of them taken. */
export function Choice<T extends string>({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
}: {
  label: string;
  /** For screen readers only: what stands above says it already. */
  hideLabel?: boolean;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1.5">
      {!hideLabel && (
        <span aria-hidden="true" className="text-[13px] font-medium text-ink-2">
          {label}
        </span>
      )}
      <div className="flex flex-wrap gap-1 rounded-[11px] bg-sunken p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-2.5 text-[13.5px] font-medium ${o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  /** Its label only for screen readers and as a tip: the icon says it. */
  iconOnly?: boolean;
  title?: string;
  disabled?: boolean;
}

/** A small switch between two or three things (the preview's size, its language), in a bar. */
export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
  wide = false,
}: {
  label: string;
  value: T;
  options: readonly Segment<T>[];
  onChange: (value: T) => void;
  /** Takes the width it is given, its choices in equal parts. */
  wide?: boolean;
}) {
  return (
    <span
      role="radiogroup"
      aria-label={label}
      className={`flex items-center gap-0.5 rounded-[11px] bg-sunken p-[3px] ${wide ? 'w-full' : ''}`}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          aria-label={o.iconOnly ? o.label : undefined}
          title={o.title ?? (o.iconOnly ? o.label : undefined)}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold disabled:opacity-40 ${wide ? 'flex-1' : ''} ${o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          {o.icon && <Icon name={o.icon} size={18} />}
          {!o.iconOnly && o.label}
        </button>
      ))}
    </span>
  );
}

/** Tabs under a heading, the chosen one underlined. */
export function TabsLine<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="-mx-4 flex gap-1 border-b border-line px-3"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`-mb-px min-h-11 border-b-2 px-3 text-[14.5px] font-semibold ${o.value === value ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
