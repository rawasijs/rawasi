import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { LeaveGuard } from './LeaveGuard';
import { FormError } from './States';

/**
 * A page's form being changed: its save stays in sight below (and at Ctrl S), and leaving the page
 * asks first. Nothing shows while there is nothing to save, but for what is `fresh`: a new record
 * has its save from the start.
 */
export function SaveBar({
  dirty,
  busy,
  error,
  mend,
  onUndo,
  form,
  fresh,
  wholeAddress,
}: {
  dirty: boolean;
  busy: boolean;
  /** The API's refusal of the last save. */
  error: unknown;
  /** What puts it right, beside its words (someone else saved meanwhile: open it again). */
  mend?: ReactNode;
  onUndo: () => void;
  /** The form it saves, by its id, where the bar is not inside it. */
  form?: string;
  /** Not saved yet: the words of its button, and what else may be pressed beside it. */
  fresh?: { submit: string; beside?: ReactNode };
  /** What is open here is in the address's search too (`LeaveGuard`). */
  wholeAddress?: boolean;
}) {
  const { t } = useTranslation();
  const save = useRef<HTMLButtonElement>(null);
  const shown = dirty || Boolean(fresh);
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      // By the key's place: an Arabic keyboard writes «س» there.
      if (!(e.metaKey || e.ctrlKey) || e.code !== 'KeyS') return;
      e.preventDefault();
      save.current?.click();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shown]);
  return (
    <>
      {shown && (
        <div className="sticky bottom-3 z-20 flex flex-col gap-2 rounded-2xl border border-line-strong bg-surface px-4 py-3 shadow-xl">
          {mend ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="min-w-0 flex-1">
                <FormError error={error} />
              </div>
              {mend}
            </div>
          ) : (
            <FormError error={error} />
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <span role="status" className="me-auto font-medium">
              {dirty && t('common.unsaved.now')}
            </span>
            {/* First among the form's buttons: Enter in a field presses it. */}
            <Button ref={save} type="submit" form={form} busy={busy} className="min-w-28">
              {fresh?.submit ?? t('common.save')}
            </Button>
            {fresh
              ? fresh.beside
              : dirty && (
                  <Button variant="ghost" onClick={onUndo} disabled={busy}>
                    {t('common.unsaved.undo')}
                  </Button>
                )}
          </div>
        </div>
      )}
      <LeaveGuard dirty={dirty} busy={busy} wholeAddress={wholeAddress} />
    </>
  );
}
