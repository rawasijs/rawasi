import type { ReactNode } from 'react';
import { COLUMN } from '../lib/ui';

/** A list page's heading band: its title, the line under it, and what goes with them (chips). */
export function PageTitle({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-brand-wash">
      <div className={`${COLUMN} py-10 sm:py-14`}>
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-lg text-muted">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
