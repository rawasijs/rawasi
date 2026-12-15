import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ICON_PATHS, type IconName } from '@starter/tokens';
import { colors, type ColorName } from '@/theme';

export type { IconName };

/** One of the shared stroke icons (the web draws the same paths). */
export function Icon({
  name,
  size = 22,
  color = 'ink',
  tint,
  strokeWidth = 1.9,
}: {
  name: IconName;
  size?: number;
  color?: ColorName;
  /** A colour given by the navigation (a tab's active tint), in place of `color`. */
  tint?: ColorValue;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path
        d={ICON_PATHS[name]}
        stroke={tint ?? colors[color]}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
