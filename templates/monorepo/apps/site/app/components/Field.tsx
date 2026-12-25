import type { ReactNode } from 'react';
import { FIELD } from '../lib/ui';

/** A question of a form: its label over it, the field, and under it what to correct. */
export function Field({
  id,
  name,
  label,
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
  value?: string;
  error?: string;
  required?: boolean;
  /** «(اختياري)», after the label of one that may be left. */
  optional?: string;
  type?: 'text' | 'email' | 'tel';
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
    'aria-describedby': error ? `${id}-error` : undefined,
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
          type={type}
          autoComplete={autoComplete}
          inputMode={type === 'text' ? undefined : type}
          dir={type === 'text' ? undefined : 'ltr'}
          // Typed left to right, and still where the Arabic page begins.
          className={`${FIELD} ${type === 'text' ? '' : 'rtl:text-right'}`}
        />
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
