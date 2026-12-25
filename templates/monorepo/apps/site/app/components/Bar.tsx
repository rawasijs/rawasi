import type { Locale } from '@rawasi/shared';
import type { Site } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { GROUNDS } from '../lib/look';
import { COLUMN } from '../lib/ui';
import { SiteLogo } from './SiteLogo';

/** Whether the page has left its top: the bar over a film takes its own ground then. */
function useScrolledAway(watch: boolean): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!watch) return;
    const look = () => setAway(window.scrollY > 24);
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => window.removeEventListener('scroll', look);
  }, [watch]);
  return away;
}

/**
 * The bar over a page: the logo (or the name) leading home, then what it holds. Its ground is the
 * identity's; over a page that opens on a film, it lies on the film until the page moves.
 */
export function Bar({
  site,
  locale,
  film = false,
  centered = false,
  children,
}: {
  site: Site;
  locale: Locale;
  /** The page opens on a film. */
  film?: boolean;
  /** The logo in the middle of a wide screen, between what comes before it and after (`order-3`). */
  centered?: boolean;
  children?: ReactNode;
}) {
  const look = site.look.header;
  const over = film && look.overFilm;
  const away = useScrolledAway(over && look.sticky);
  return (
    // Over a film the bar takes no room of its own.
    <header
      className={`z-30 border-b transition-colors ${look.sticky ? 'sticky top-0' : 'relative'} ${
        over
          ? `ground-dark border-transparent ${away ? '' : 'bg-transparent!'} -mb-[calc(4rem+1px)]`
          : GROUNDS[look.ground]
      }`}
    >
      <div
        className={`${COLUMN} relative flex min-h-16 items-center gap-3 ${centered ? 'lg:grid lg:grid-cols-[1fr_auto_1fr]' : ''}`}
      >
        <Link
          to={sitePaths.home(locale)}
          className={`flex min-h-11 min-w-0 items-center rounded-control font-display text-lg leading-tight font-bold text-ink max-lg:me-auto sm:shrink-0 ${centered ? 'lg:order-2' : ''}`}
        >
          <SiteLogo site={site} dark={over || look.ground !== 'light'} />
        </Link>
        {children}
      </div>
    </header>
  );
}
