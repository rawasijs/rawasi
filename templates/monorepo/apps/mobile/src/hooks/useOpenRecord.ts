import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { errorMessage } from '@/utils/errors';

/**
 * One record on its screen: read each time the screen is seen (what changed elsewhere shows), and
 * one action at a time on it, its refusal shown above the buttons. `read` must be stable (module
 * level).
 */
export function useOpenRecord<T, What extends string>(
  id: string,
  read: (id: string) => Promise<T>,
) {
  const [record, setRecord] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<What | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRecord(await read(id));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id, read]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** What the API answers with, if anything, is the record as it is now. True once it is done. */
  const run = async (what: What, work: () => Promise<T | void>): Promise<boolean> => {
    setBusy(what);
    setFailure(null);
    try {
      const now = await work();
      if (now) setRecord(now);
      return true;
    } catch (e) {
      setFailure(errorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  return { record, error, failure, busy, retry: load, run };
}
