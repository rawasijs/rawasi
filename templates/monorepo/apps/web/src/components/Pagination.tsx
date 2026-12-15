import { useTranslation } from 'react-i18next';

/** Where this page sits in the list, and the way to the next one. */
export function Pagination({
  page,
  limit,
  total,
  onPage,
  note,
}: {
  page: number;
  limit: number;
  total: number;
  onPage: (page: number) => void;
  note?: string;
}) {
  const { t } = useTranslation();
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const last = Math.max(1, Math.ceil(total / limit));
  const btn =
    'min-h-10 rounded-[9px] border border-line-strong bg-surface px-3.5 text-ink-2 hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50';
  return (
    <nav
      aria-label={t('common.showing', { from, to, total })}
      className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line-soft px-3.5 py-2.5 text-[13px] text-muted"
    >
      <span className="num">
        {t('common.showing', { from, to, total })}
        {note && ` · ${note}`}
      </span>
      {last > 1 && (
        <span className="flex gap-1.5">
          <button
            type="button"
            className={btn}
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            {t('common.previous')}
          </button>
          <button
            type="button"
            className={btn}
            disabled={page >= last}
            onClick={() => onPage(page + 1)}
          >
            {t('common.next')}
          </button>
        </span>
      )}
    </nav>
  );
}
