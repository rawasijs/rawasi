import { LOCALE } from '@starter/shared';
import { ICON_PATHS, type IconName } from '@starter/tokens';

export type { IconName };

/** Drawn for reading from the right: turned over for a language read from the left. */
const ONE_WAY: ReadonlySet<IconName> = new Set(['back', 'forward', 'logout', 'rail', 'list']);

/** One of the shared stroke icons, coloured by the text around it. */
export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={
        LOCALE !== 'ar' && ONE_WAY.has(name) ? `-scale-x-100 ${className ?? ''}` : className
      }
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/** An icon on its own tint: what a list, a setting or an empty page is about. */
export function IconTile({
  name,
  size = 'md',
  className = '',
}: {
  name: IconName;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const box = { sm: 'size-10 rounded-[10px]', md: 'size-11 rounded-xl', lg: 'size-14 rounded-2xl' };
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center bg-brand-wash text-brand ${box[size]} ${className}`}
    >
      <Icon name={name} size={size === 'lg' ? 26 : size === 'md' ? 20 : 18} />
    </span>
  );
}
