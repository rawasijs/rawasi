import type { ReactNode } from 'react';

/** On or off, at once (a setting that is saved with a form is a checkbox). */
export function Switch({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] px-2 text-start"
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
