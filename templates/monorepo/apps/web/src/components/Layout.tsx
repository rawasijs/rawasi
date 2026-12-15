import type { ReactNode } from 'react';

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        {eyebrow && <p className="text-[13px] text-faint">{eyebrow}</p>}
        <h1 className="font-display text-[28px] leading-[1.35] font-semibold">{title}</h1>
        {subtitle && <p className="max-w-3xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </header>
  );
}

export function Card({
  children,
  className = '',
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div' | 'aside';
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  return (
    <Tag {...rest} className={`rounded-[14px] border border-line bg-surface ${className}`}>
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  aside,
  id,
}: {
  title: ReactNode;
  aside?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
      <h2 id={id} className="font-display text-[16.5px] font-semibold">
        {title}
      </h2>
      {aside}
    </div>
  );
}

/**
 * A horizontally scrolling box for a wide table on a narrow screen. Positioned, so text hidden for
 * screen readers (absolutely placed) stays inside it instead of widening the page.
 */
export function TableBox({ children }: { children: ReactNode }) {
  return <div className="relative overflow-x-auto">{children}</div>;
}

/** Text only screen readers hear (a column with buttons, an icon's meaning). */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
