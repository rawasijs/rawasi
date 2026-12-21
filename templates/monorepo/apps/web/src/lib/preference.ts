import { useState } from 'react';

/** What was kept under `key`, or `fallback`: a blocked or broken storage is an empty one. */
export function readPreference<T>(key: string, fallback: T): T {
  try {
    const kept = localStorage.getItem(key);
    return kept === null ? fallback : (JSON.parse(kept) as T);
  } catch {
    return fallback;
  }
}

export function writePreference(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not kept: it lasts for this visit.
  }
}

/** A choice about the screen itself (a folded menu), kept in this browser and nowhere else. */
export function usePreference<T>(key: string, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => readPreference(key, fallback));
  return [
    value,
    (next) => {
      setValue(next);
      writePreference(key, next);
    },
  ];
}
