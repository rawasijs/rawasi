import type { ColorValue } from 'react-native';

// Props react-native-web reads in the web preview (`pnpm build:web`); the phones ignore them.
declare module 'react-native' {
  interface ViewProps {
    /** The writing direction of this view and everything in it (start/end resolve by it). */
    dir?: 'ltr' | 'rtl' | 'auto';
  }
  interface SwitchProps {
    /** The thumb's colour while on (`thumbColor` is only the off colour there). */
    activeThumbColor?: ColorValue;
  }
}
