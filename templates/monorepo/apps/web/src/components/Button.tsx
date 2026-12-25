import type { ComponentProps, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover disabled:bg-brand-muted',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-sunken disabled:opacity-50',
  outline: 'bg-surface text-brand border border-brand hover:bg-brand-wash disabled:opacity-50',
  danger: 'bg-danger text-on-danger hover:brightness-90 disabled:bg-danger-muted',
  ghost: 'bg-transparent text-muted hover:bg-sunken disabled:opacity-50',
};

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 font-semibold transition-colors disabled:cursor-not-allowed';

function buttonClass(variant: Variant = 'primary', extra = '') {
  return `${BASE} ${VARIANTS[variant]} ${extra}`;
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
  icon?: IconName;
  busy?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  icon,
  busy,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={buttonClass(variant, className)}
      aria-busy={busy || undefined}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = 'primary',
  icon,
  className = '',
  children,
  ...rest
}: LinkProps & { variant?: Variant; icon?: IconName }) {
  return (
    <Link {...rest} className={buttonClass(variant, `no-underline ${className}`)}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </Link>
  );
}

/** A square button that only shows an icon: its name goes to screen readers. */
export function IconButton({
  icon,
  label,
  tone = 'plain',
  className = '',
  ...rest
}: ComponentProps<'button'> & {
  icon: IconName;
  label: string;
  tone?: 'plain' | 'brand' | 'danger';
}) {
  const tones = {
    plain: 'border-line-strong bg-surface text-ink-2 hover:bg-sunken',
    brand: 'border-brand bg-brand text-on-brand hover:bg-brand-hover',
    danger: 'border-danger-line bg-surface text-danger hover:bg-danger-soft',
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`inline-flex size-11 items-center justify-center rounded-[10px] border ${tones[tone]} ${className}`}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}
