import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** Whether the page's script runs: what needs it is drawn only then. */
export const useScript = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
