import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LinkDialog, type PickedLink } from './LinkDialog';
import { LinkSummary } from './LinkSummary';
import type { Way } from './words';

/**
 * Where a button or a menu's link leads, picked and never typed: a page of the site by its name, a
 * part of the page, WhatsApp, a call, an email, or an address elsewhere. It says so when visitors
 * would find nothing there.
 */
export function LinkField({
  label,
  hint,
  error,
  value,
  onChange,
  ways,
  same,
  required = false,
  disabled = false,
  hideLabel = false,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  /** The link as it is saved: a path, `#anchor`, `https://…`, `tel:…`; empty for none. */
  value: string;
  onChange: (href: string, picked?: PickedLink) => void;
  /** Fewer ways than all (a redirect cannot call). */
  ways?: readonly Way[];
  /** What it follows while it is empty: a phone's link, the computer's. */
  same?: string;
  /** It may be changed, not taken off. */
  required?: boolean;
  disabled?: boolean;
  /** For screen readers only, where the row says it. */
  hideLabel?: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const note = error ?? hint;
  const invalid = Boolean(error);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span
        id={`${id}-label`}
        className={hideLabel ? 'sr-only' : 'text-[13px] font-medium text-ink-2'}
      >
        {label}
      </span>
      <div
        className={`flex min-h-11 items-stretch overflow-hidden rounded-[10px] border bg-surface ${invalid ? 'border-danger' : 'border-field'} ${disabled ? 'bg-sunken' : 'focus-within:border-brand'}`}
      >
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-labelledby={`${id}-label ${id}-value`}
          aria-describedby={note ? `${id}-note` : undefined}
          aria-invalid={invalid || undefined}
          onClick={() => setOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1 text-start enabled:hover:bg-sunken"
        >
          <span id={`${id}-value`} className="flex min-w-0 flex-1">
            {value ? (
              <LinkSummary href={value} />
            ) : same ? (
              <span className="flex min-w-0 flex-1 opacity-55">
                <LinkSummary href={same} />
              </span>
            ) : (
              <span className="truncate text-faint">{t('cms.links.pick')}</span>
            )}
          </span>
          <Icon name="forward" size={16} className="shrink-0 text-faint" />
        </button>
        {value && !required && !disabled && (
          <IconButton
            icon="close"
            label={t('cms.links.clear')}
            className="h-auto w-10 shrink-0 rounded-none border-0 border-s border-line-soft bg-transparent text-muted"
            onClick={() => onChange('')}
          />
        )}
      </div>
      {note && (
        <span
          id={`${id}-note`}
          className={`text-[12.5px] ${invalid ? 'text-danger' : 'text-faint'}`}
        >
          {note}
        </span>
      )}
      <LinkDialog
        open={open}
        value={value}
        ways={ways}
        onPick={(picked) => {
          onChange(picked.href, picked);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
