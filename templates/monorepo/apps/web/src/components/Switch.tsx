import type { ReactNode } from 'react';

/** On or off, at once (a setting that is saved with a form is a checkbox). */
export function Switch({
  checked,
  onChange,
  disabled = false,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] px-2 text-start disabled:cursor-default disabled:opacity-60"
    >
      {children}
      <span
        aria-hidden="true"
        className={`flex h-6 w-[42px] shrink-0 items-center rounded-full px-[3px] transition-colors ${checked ? 'justify-end bg-brand' : 'bg-field'}`}
      >
        <span className={`size-[18px] rounded-full ${checked ? 'bg-on-brand' : 'bg-surface'}`} />
      </span>
    </button>
  );
}

/** The same in a list's row, saved the moment it is pressed: its name goes to screen readers. */
export function RowSwitch({
  checked,
  label,
  busy = false,
  disabled = false,
  onChange,
}: {
  checked: boolean;
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={busy || undefined}
      title={label}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 min-w-11 items-center disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span
        aria-hidden="true"
        className={`flex h-6 w-[42px] shrink-0 items-center rounded-full px-[3px] transition-colors ${checked ? 'justify-end bg-brand' : 'bg-field'}`}
      >
        <span className={`size-[18px] rounded-full ${checked ? 'bg-on-brand' : 'bg-surface'}`} />
      </span>
    </button>
  );
}
