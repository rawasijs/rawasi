import { useEffect, useRef } from 'react';

/** Escape anywhere on the page, unless an open dialog or list takes it for itself. */
export function useEscape(onEscape: () => void) {
  const now = useRef(onEscape);
  useEffect(() => {
    now.current = onEscape;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (!document.querySelector('dialog[open]')) now.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
