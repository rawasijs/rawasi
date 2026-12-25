import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { ToastContext, type ShowToast } from './useToast';

/** One short message at a time, read out to screen readers, gone after a few seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback<ShowToast>((text, undo) => {
    setMessage({ text, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), undo ? 8000 : 3500);
  }, []);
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
    <ToastContext.Provider value={show}>
      {children}
      <div
        ref={box}
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-auto bottom-4 z-50 m-0 mx-auto w-fit border-0 bg-transparent p-0 sm:bottom-6 sm:max-w-md"
      >
        {message && (
          <div className="flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-ground shadow-lg">
            <Icon name="check" size={18} className="shrink-0" />
            {message.text}
            {message.undo && (
              <button
                type="button"
                onClick={() => {
                  message.undo?.();
                  setMessage(null);
                }}
                className="pointer-events-auto -my-2 -me-2 min-h-10 shrink-0 rounded-lg px-2.5 font-semibold underline underline-offset-4"
              >
                {t('common.undo')}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
