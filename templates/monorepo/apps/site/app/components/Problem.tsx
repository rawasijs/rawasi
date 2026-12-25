import { sitePaths } from '@starter/shared';
import { Link } from 'react-router';
import { useLocale, useStrings } from '../lib/i18n';
import { isOpen } from '../lib/options';
import { useSite } from '../lib/site';
import { Icon } from './Icon';

/** What a page with nothing on it, or one that failed, shows: what happened and the way home. */
export function Problem({ kind }: { kind: 'notFound' | 'error' }) {
  const locale = useLocale();
  const words = useStrings();
  const site = useSite();
  const text = kind === 'notFound' ? words.notFound : words.error;
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center sm:py-28">
      <p className="font-display text-6xl font-bold text-brand-muted" aria-hidden="true">
        {kind === 'notFound' ? '404' : '500'}
      </p>
      <h1 className="mt-4 font-display text-3xl font-bold text-ink">{text.title}</h1>
      <p className="mt-3 text-lg text-muted">{text.text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to={sitePaths.home(locale)}
          className="inline-flex min-h-11 items-center gap-2 rounded-control bg-brand px-5 font-semibold text-surface hover:bg-brand-hover"
        >
          {words.notFound.home}
        </Link>
        {kind === 'notFound' && isOpen(site?.options, 'search') && (
          <Link
            to={sitePaths.search(locale)}
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line-strong bg-surface px-5 font-semibold text-ink-2 hover:bg-sunken"
          >
            <Icon name="search" size={18} />
            {words.search.title}
          </Link>
        )}
      </div>
    </section>
  );
}
