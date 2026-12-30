import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { FormError } from './States';

const WIDTHS = { small: 'max-w-[440px]', medium: 'max-w-[620px]', large: 'max-w-[920px]' };

/** A modal on the browser's own `<dialog>`: focus is trapped, Escape closes, the page behind is inert. */
export function Dialog({
  open,
  title,
  onClose,
  size = 'small',
  children,
}: {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  /** A question; something picked from a list; a table. */
  size?: keyof typeof WIDTHS;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    // jsdom has no showModal: tests see the dialog's content all the same.
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    if (!open && d.open) d.close?.();
  }, [open]);
  return (
    <dialog
      ref={ref}
      // React passes `close` up to a dialog this one was opened from: each closes for itself only.
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
      className={`m-auto w-[calc(100%-32px)] ${WIDTHS[size]} rounded-2xl border-0 bg-surface p-[22px] text-ink shadow-xl backdrop:bg-black/50`}
    >
      {open && (
        <div className="flex flex-col gap-3.5">
          <h2 id={titleId} className="font-display text-[19px] font-semibold">
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** "Delete X?": what is lost, then the red button, with the API's answer if it refuses. */
export function ConfirmDialog({
  open,
  title,
  text,
  confirm,
  calm = false,
  stopped = false,
  busy,
  error,
  children,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirm: string;
  /** Nothing is lost by it: its button is the app's own colour. */
  calm?: boolean;
  /** It cannot be done now: only what stands in its way (`children`) is shown. */
  stopped?: boolean;
  busy?: boolean;
  error?: unknown;
  /** More to know before saying yes (what else it touches). */
  children?: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} title={title} onClose={onClose}>
      {!stopped && <p className="text-muted">{text}</p>}
      {children}
      <FormError error={error} />
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          {t(stopped ? 'common.close' : 'common.cancel')}
        </Button>
        {!stopped && (
          <Button variant={calm ? 'primary' : 'danger'} busy={busy} onClick={onConfirm}>
            {confirm}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
