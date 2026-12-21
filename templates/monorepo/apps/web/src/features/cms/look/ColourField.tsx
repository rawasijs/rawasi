import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@starter/tokens';
import { Field, Input } from '@/components/Field';

const READY = [
  '#0f766e',
  '#1d4ed8',
  '#4338ca',
  '#7e22ce',
  '#be123c',
  '#b45309',
  '#15803d',
  '#0369a1',
  '#334155',
  '#111827',
];
const isColour = (text: string) => /^#[0-9a-f]{6}$/i.test(text);

/** A colour: from a few ready ones, the browser's own picker, or its code. Null is `none`. */
export function ColourField({
  label,
  hint,
  error,
  none,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  error?: string;
  /** What having none of its own means («لون المشروع»). */
  none: string;
  value: string | null;
  onChange: (colour: string | null) => void;
}) {
  const { t } = useTranslation();
  // The code while it is typed: not a colour until its last letter.
  const [typed, setTyped] = useState<string | null>(null);
  const set = (colour: string | null) => {
    setTyped(null);
    onChange(colour);
  };
  return (
    <div className="flex flex-col gap-2">
      <Field label={label} hint={hint} error={error}>
        {(p) => (
          <span className="flex items-center gap-2">
            <input
              type="color"
              aria-label={t('cms.look.pick', { name: label })}
              value={value ?? BRAND}
              onChange={(e) => set(e.target.value)}
              className="h-11 w-14 shrink-0 cursor-pointer rounded-[10px] border border-field bg-surface p-1"
            />
            <Input
              {...p}
              dir="ltr"
              value={typed ?? value ?? ''}
              placeholder={none}
              onChange={(e) => {
                const text = e.target.value.trim();
                if (isColour(text)) set(text.toLowerCase());
                else if (text) setTyped(text);
                else set(null);
              }}
              onBlur={() => setTyped(null)}
            />
          </span>
        )}
      </Field>
      <span
        role="group"
        aria-label={t('cms.look.ready', { name: label })}
        className="flex flex-wrap gap-1.5"
      >
        {READY.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={value === c}
            onClick={() => set(c)}
            className={`size-8 rounded-full ${value === c ? 'outline-2 outline-offset-2 outline-ink' : ''}`}
            style={{ background: c }}
          />
        ))}
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => set(null)}
          className={`min-h-8 rounded-full border px-3 text-[12.5px] ${value === null ? 'border-brand text-brand' : 'border-line-strong text-muted'}`}
        >
          {none}
        </button>
      </span>
    </div>
  );
}
