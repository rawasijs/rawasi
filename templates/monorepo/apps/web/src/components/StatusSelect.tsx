import type { Tone } from '@starter/shared';
import { Chip } from './Chip';
import { Icon } from './Icon';

const TONES: Record<Tone, string> = {
  brand: 'bg-brand-soft text-brand',
  amber: 'bg-amber-soft text-amber',
  danger: 'bg-danger-soft text-danger',
  stone: 'bg-stone-soft text-stone',
  plain: 'bg-sunken text-muted',
};

/** A record's status in its row, changed where it is seen; only shown to who may not change it. */
export function StatusSelect<S extends string>({
  label,
  value,
  options,
  tones,
  nameOf,
  disabled = false,
  busy = false,
  onChange,
}: {
  label: string;
  value: S;
  options: readonly S[];
  tones: Record<S, Tone>;
  nameOf: (status: S) => string;
  disabled?: boolean;
  busy?: boolean;
  onChange: (status: S) => void;
}) {
  if (disabled) return <Chip tone={tones[value]}>{nameOf(value)}</Chip>;
  return (
    <span
      className={`relative inline-flex items-center rounded-full ${TONES[tones[value]]} ${busy ? 'opacity-60' : ''}`}
    >
      <select
        aria-label={label}
        value={value}
        disabled={busy}
        onChange={(e) => onChange(e.target.value as S)}
        className="min-h-9 cursor-pointer appearance-none rounded-full bg-transparent ps-3 pe-8 text-[13px] font-semibold [&>option]:bg-surface [&>option]:text-ink"
      >
        {options.map((s) => (
          <option key={s} value={s}>
            {nameOf(s)}
          </option>
        ))}
      </select>
      <Icon name="down" size={14} className="pointer-events-none absolute end-2.5" />
    </span>
  );
}
