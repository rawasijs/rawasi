import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from './Icon';

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  back,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  /** The page this one belongs to («الإعدادات»), one press away above the title. */
  back?: { to: string; label: string; state?: unknown };
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        {back && (
          <Link
            to={back.to}
            state={back.state}
            className="-ms-1 inline-flex min-h-8 items-center gap-1 self-start rounded-md pe-2 text-[13px] font-semibold text-brand no-underline hover:underline"
          >
            <Icon name="back" size={15} />
            {back.label}
          </Link>
        )}
        {eyebrow && <p className="text-[13px] text-faint">{eyebrow}</p>}
        <h1 className="font-display text-[25px] leading-[1.35] font-semibold sm:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="max-w-3xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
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
    <Tag {...rest} className={`rounded-2xl border border-line bg-surface ${className}`}>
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
