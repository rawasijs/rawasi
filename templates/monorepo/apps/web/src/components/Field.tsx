import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Icon } from './Icon';

const CONTROL =
  'min-h-11 w-full rounded-[10px] border bg-surface px-3 text-ink placeholder:text-faint disabled:bg-sunken';

/** A labelled control with its hint or error under it, wired for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
  className = '',
  hideLabel = false,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  /** For screen readers only, where the row around it says it. */
  hideLabel?: boolean;
  children: (props: {
    id: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
  }) => ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-[13px] font-medium text-ink-2'}>
        {label}
      </label>
      {children({
        id,
        'aria-describedby': note ? noteId : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {note && (
        <span id={noteId} className={`text-[12.5px] ${error ? 'text-danger' : 'text-faint'}`}>
          {note}
        </span>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className = '', ...rest }, ref) {
    const invalid = rest['aria-invalid'];
    return (
      <input
        ref={ref}
        {...rest}
        className={`${CONTROL} ${invalid ? 'border-danger' : 'border-field'} ${className}`}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className = '', ...rest }, ref) {
    return (
      <span className={`relative block min-w-0 ${className}`}>
        <select
          ref={ref}
          {...rest}
          className={`${CONTROL} cursor-pointer appearance-none truncate border-field pe-10 disabled:cursor-default`}
        />
        <Icon
          name="down"
          size={18}
          className="pointer-events-none absolute inset-y-0 end-3 my-auto text-muted"
        />
      </span>
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className = '', ...rest }, ref) {
  const invalid = rest['aria-invalid'];
  return (
    <textarea
      ref={ref}
      rows={3}
      {...rest}
      className={`${CONTROL} resize-y py-2.5 ${invalid ? 'border-danger' : 'border-field'} ${className}`}
    />
  );
});

/** An amount in riyals: digits left to right, the currency beside it. */
export const MoneyInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { currency: string }
>(function MoneyInput({ currency, className = '', ...rest }, ref) {
  const invalid = rest['aria-invalid'];
  return (
    <span
      className={`flex min-h-11 w-full min-w-0 items-center gap-2 rounded-[10px] border bg-surface px-3 ${invalid ? 'border-danger' : 'border-field'}`}
    >
      <input
        ref={ref}
        inputMode="decimal"
        dir="ltr"
        autoComplete="off"
        {...rest}
        className={`num w-0 min-w-0 flex-1 bg-transparent text-end text-[15px] font-semibold text-ink outline-none ${className}`}
      />
      <span className="text-faint">{currency}</span>
    </span>
  );
});
