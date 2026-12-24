import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { ToastContext } from './useToast';

/** One short message at a time, read out to screen readers, gone after a few seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3500);
  }, []);
  const value = useMemo(() => show, [show]);
  // Always there, so it is read out; raised again for each message, above a panel or a dialog
  // opened since the last one.
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    // An older browser keeps the box where its classes put it.
    if (!el || typeof el.showPopover !== 'function') return;
    el.popover = 'manual';
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }, [message]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        ref={box}
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-auto start-4 bottom-4 z-50 m-0 max-w-[calc(100vw-32px)] border-0 bg-transparent p-0 sm:start-6 sm:bottom-6 sm:max-w-sm"
      >
        {message && (
          <div className="flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-ground shadow-lg">
            <Icon name="check" size={18} className="shrink-0" />
            {message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
