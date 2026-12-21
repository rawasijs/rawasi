import { ICON_PATHS } from '@starter/tokens';
import type { IconName } from '@/components/Icon';

/** An icon kept by name, or a star for one this app does not draw. */
export const iconOf = (name: string): IconName =>
  Object.hasOwn(ICON_PATHS, name) ? (name as IconName) : 'star';
