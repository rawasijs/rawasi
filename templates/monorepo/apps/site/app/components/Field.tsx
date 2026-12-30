import type { ReactNode } from 'react';
import { FIELD } from '../lib/ui';

/** The keys a phone shows for each. */
const KEYS = {
  text: undefined,
  email: 'email',
  tel: 'tel',
  number: 'decimal',
  date: undefined,
} as const;

/** A question of a form: its label over it, the field, and under it a line and what to correct. */
export function Field({
  id,
  name,
  label,
  hint,
  value = '',
  error,
  required = false,
  optional,
  type = 'text',
  autoComplete,
  placeholder,
  rows,
  className,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  value?: string;
  error?: string;
  required?: boolean;
  /** «(اختياري)», after the label of one that may be left. */
  optional?: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'date';
  autoComplete?: string;
  placeholder?: string;
  /** A box of so many lines. */
  rows?: number;
  className?: string;
}) {
  const shared = {
    id,
    name,
    defaultValue: value,
    required,
    placeholder,
    'aria-invalid': error ? true : undefined,
    'aria-describedby':
      [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
  };
  return (
    <div className={className}>
      <label htmlFor={id} className="font-medium text-ink">
        {label}
        {optional && <span className="ms-1 text-sm font-normal text-faint">{optional}</span>}
      </label>
      {rows ? (
        <textarea {...shared} rows={rows} className={`${FIELD} py-3 leading-relaxed`} />
      ) : (
        <input
          {...shared}
          // A number is typed as a text: with any digits, and never changed by the wheel.
          type={type === 'number' ? 'text' : type}
          autoComplete={autoComplete}
          inputMode={KEYS[type]}
          dir={type === 'text' ? undefined : 'ltr'}
          // Typed left to right, and still where the Arabic page begins.
          className={`${FIELD} ${type === 'text' ? '' : 'rtl:text-right'}`}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** The field only robots fill: people never see it, and what comes with it is dropped. */
export const Trap = ({ name }: { name: string }) => (
  <div aria-hidden="true" className="sr-only">
    <input type="text" name={name} tabIndex={-1} autoComplete="off" defaultValue="" />
  </div>
);

/** What went wrong with the whole form, over it. */
export const FormProblem = ({ children }: { children: ReactNode }) => (
  <p
    role="alert"
    className="rounded-control border border-danger-line bg-danger-soft p-4 text-danger"
  >
    {children}
  </p>
);
