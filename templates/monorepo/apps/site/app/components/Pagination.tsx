import { Link } from 'react-router';
import { t, useStrings } from '../lib/i18n';
import { Icon } from './Icon';

const STEP =
  'inline-flex min-h-11 items-center gap-2 rounded-control border border-line-strong bg-surface px-4 font-medium text-ink-2 hover:bg-sunken';

/**
 * The way through a paged list: the page before (`previous`), «page x of y», the page after
 * (`next`). Each is a link (`hrefFor`), so it works without script and search engines follow it.
 */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  label,
  previous,
  next,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  label: string;
  previous: string;
  next: string;
}) {
  const words = useStrings();
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-10 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link to={hrefFor(page - 1)} rel="prev" className={STEP}>
          <Icon name="back" size={18} directional />
          {previous}
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-muted">{t(words.blog.page, { page, pages: totalPages })}</p>
      {page < totalPages ? (
        <Link to={hrefFor(page + 1)} rel="next" className={STEP}>
          {next}
          <Icon name="forward" size={18} directional />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
