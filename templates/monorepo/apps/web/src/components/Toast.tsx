import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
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
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-6 start-6 z-50 max-w-sm"
      >
        {message && (
          <div className="flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
            <Icon name="check" size={18} className="text-brand-muted" />
            {message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
