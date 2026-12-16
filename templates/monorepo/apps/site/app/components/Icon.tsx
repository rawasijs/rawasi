import { ICON_PATHS, type IconName } from '@starter/tokens';

export type { IconName };

/**
 * One of the shared stroke icons, coloured by the text around it. `forward` and `back` point the
 * Arabic way; `directional` turns them around on an English page.
 */
export function Icon({
  name,
  size = 20,
  directional = false,
  className = '',
}: {
  name: IconName;
  size?: number;
  directional?: boolean;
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
      focusable="false"
      className={`shrink-0 ${directional ? 'ltr:-scale-x-100' : ''} ${className}`}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
