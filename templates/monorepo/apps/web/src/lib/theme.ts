import { useSyncExternalStore } from 'react';
import { readPreference, writePreference } from './preference';

/** How the app looks: light, dark, or as the device is set. */
export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

const KEY = 'app.theme';
const listeners = new Set<() => void>();
// jsdom has no matchMedia.
const deviceDark = () => window.matchMedia?.('(prefers-color-scheme: dark)');

const stored = readPreference<Theme>(KEY, 'light');
let theme: Theme = THEMES.includes(stored) ? stored : 'light';

/** Puts the theme on the page: `data-theme` picks the colours (`@starter/tokens/dark.css`). */
function apply() {
  const dark = theme === 'dark' || (theme === 'system' && Boolean(deviceDark()?.matches));
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  // The phone browser's own bar takes the top bar's colour.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--color-surface').trim());
}

/** Called once before the app draws, so it never flashes in the other theme. */
export function startTheme() {
  apply();
  deviceDark()?.addEventListener('change', apply);
}

export function setTheme(next: Theme) {
  theme = next;
  writePreference(KEY, next);
  apply();
  listeners.forEach((l) => l());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => theme,
  );
}
