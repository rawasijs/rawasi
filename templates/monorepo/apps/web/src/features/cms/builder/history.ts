import { useCallback, useState } from 'react';

interface Steps<T> {
  past: T[];
  now: T;
  future: T[];
  /** What the last change was to: more of the same joins it. */
  last: string | null;
}

const KEPT = 100;

/**
 * A value with its steps back and forth. Changes to the same thing in a row (letters typed in one
 * field) are one step: they name it with `about`.
 */
export function useHistory<T>(initial: () => T) {
  const [steps, setSteps] = useState<Steps<T>>(() => ({
    past: [],
    now: initial(),
    future: [],
    last: null,
  }));
  const change = useCallback((next: (now: T) => T, about?: string) => {
    setSteps((s) => {
      const now = next(s.now);
      if (now === s.now) return s;
      const joins = about !== undefined && about === s.last;
      return {
        past: joins ? s.past : [...s.past, s.now].slice(-KEPT),
        now,
        future: [],
        last: about ?? null,
      };
    });
  }, []);
  const undo = useCallback(
    () =>
      setSteps((s) =>
        s.past.length === 0
          ? s
          : {
              past: s.past.slice(0, -1),
              now: s.past.at(-1)!,
              future: [s.now, ...s.future],
              last: null,
            },
      ),
    [],
  );
  const redo = useCallback(
    () =>
      setSteps((s) =>
        s.future.length === 0
          ? s
          : {
              past: [...s.past, s.now],
              now: s.future[0]!,
              future: s.future.slice(1),
              last: null,
            },
      ),
    [],
  );
  /** Changes the value without a step to come back from: what the server made of a save. */
  const settle = useCallback(
    (next: (now: T) => T) => setSteps((s) => ({ ...s, now: next(s.now), last: null })),
    [],
  );
  /** Starts over from a value: another version opened. */
  const reset = useCallback((now: T) => setSteps({ past: [], now, future: [], last: null }), []);
  return {
    value: steps.now,
    change,
    undo,
    redo,
    reset,
    settle,
    canUndo: steps.past.length > 0,
    canRedo: steps.future.length > 0,
  };
}
