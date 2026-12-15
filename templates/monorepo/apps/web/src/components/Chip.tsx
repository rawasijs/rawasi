import type { ReactNode } from 'react';
import type { Tone } from '@starter/shared';

const TONES: Record<Tone, string> = {
  brand: 'bg-brand-soft text-brand',
  amber: 'bg-amber-soft text-amber',
  danger: 'bg-danger-soft text-danger',
  stone: 'bg-stone-soft text-stone',
  plain: 'bg-sunken text-muted',
};

/** A status in words, on a tint: colour is never the only sign. */
export function Chip({
  tone = 'plain',
  children,
  className = '',
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
