import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

/** Something to paste elsewhere (an address, a command, a key): shown as it is, copied in a press. */
export function CopyField({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const lines = value.includes('\n');
  return (
    <div
      className={`flex min-w-0 gap-2 rounded-[10px] border border-line-strong bg-sunken p-1 ps-3 ${lines ? 'items-start' : 'items-center'}`}
    >
      <code
        dir="ltr"
        aria-label={label}
        className={`min-w-0 flex-1 overflow-x-auto py-2 text-left font-mono text-[13px] ${lines ? 'whitespace-pre' : 'whitespace-nowrap'}`}
      >
        {value}
      </code>
      <button
        type="button"
        className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold ${copied ? 'bg-brand-soft text-brand' : 'bg-surface text-ink hover:bg-brand-wash'}`}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2_000);
          });
        }}
      >
        <Icon name={copied ? 'check' : 'copy'} size={16} />
        <span role="status">{copied ? t('common.copied') : t('common.copy')}</span>
        <span className="sr-only">{label}</span>
      </button>
    </div>
  );
}
