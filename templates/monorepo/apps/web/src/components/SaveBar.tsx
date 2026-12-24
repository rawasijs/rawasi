import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router';
import { Button } from './Button';
import { ConfirmDialog } from './Dialog';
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
  onUndo,
  form,
  fresh,
}: {
  dirty: boolean;
  busy: boolean;
  /** The API's refusal of the last save. */
  error: unknown;
  onUndo: () => void;
  /** The form it saves, by its id, where the bar is not inside it. */
  form?: string;
  /** Not saved yet: the words of its button, and what else may be pressed beside it. */
  fresh?: { submit: string; beside?: ReactNode };
}) {
  const { t } = useTranslation();
  const save = useRef<HTMLButtonElement>(null);
  const shown = dirty || Boolean(fresh);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !busy && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [dirty]);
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
          <FormError error={error} />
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
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title={t('common.unsaved.title')}
        text={t('common.unsaved.text')}
        confirm={t('common.unsaved.confirm')}
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
    </>
  );
}
