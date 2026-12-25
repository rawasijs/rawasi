import { businessToday } from '@rawasi/shared';
import { createContext, useContext, useSyncExternalStore } from 'react';

/** The day the page was made on, in Riyadh (`2026-12-31`). */
export const MadeOn = createContext('');

const never = () => () => undefined;

/**
 * Today in Riyadh. The page may be a copy kept since yesterday, so once its script runs the day is
 * the visitor's own.
 */
export function useToday(): string {
  const made = useContext(MadeOn);
  return useSyncExternalStore(
    never,
    () => businessToday(new Date()),
    () => made,
  );
}
