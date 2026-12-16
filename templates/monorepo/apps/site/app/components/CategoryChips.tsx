import type { PublicCategory } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { Link } from 'react-router';
import { useLocale, useStrings } from '../lib/i18n';

const CHIP =
  'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors';
const IDLE = 'border-line-strong bg-surface text-ink-2 hover:border-brand hover:text-brand';
const ACTIVE = 'border-brand bg-brand text-surface';

/** The blog's categories as links (those with posts, and the one shown), «all» first. */
export function CategoryChips({
  categories,
  active,
}: {
  categories: readonly PublicCategory[];
  /** The category shown, or null on the blog itself (a tag's page: none). */
  active: string | null | undefined;
}) {
  const locale = useLocale();
  const words = useStrings();
  const shown = categories.filter((c) => c.postsCount > 0 || c.slug === active);
  if (shown.length === 0) return null;
  return (
    <nav aria-label={words.blog.categories} className="mt-6">
      <ul className="flex flex-wrap gap-2">
        <li>
          <Link
            to={sitePaths.blog(locale)}
            className={`${CHIP} ${active === null ? ACTIVE : IDLE}`}
            aria-current={active === null ? 'page' : undefined}
          >
            {words.blog.all}
          </Link>
        </li>
        {shown.map((c) => (
          <li key={c.id}>
            <Link
              to={sitePaths.category(locale, c.slug)}
              className={`${CHIP} ${c.slug === active ? ACTIVE : IDLE}`}
              aria-current={c.slug === active ? 'page' : undefined}
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
