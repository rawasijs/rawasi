import { useMemo, type ReactNode } from 'react';
import type { LinkTarget } from '@starter/api-types';
import { LinksContext, type LinksHere } from './context';

const nowhere = () => '';

/** What the links inside it need: their language, and what they open, as the API said it. */
export function LinksOf({
  locale,
  targets,
  places = null,
  anchorOf = nowhere,
  children,
}: Partial<Pick<LinksHere, 'places' | 'anchorOf'>> &
  Pick<LinksHere, 'locale'> & {
    targets: readonly LinkTarget[] | undefined;
    children: ReactNode;
  }) {
  const known = useMemo(() => new Map((targets ?? []).map((t) => [t.path, t])), [targets]);
  const value = useMemo(
    () => ({ locale, targets: known, places, anchorOf }),
    [locale, known, places, anchorOf],
  );
  return <LinksContext value={value}>{children}</LinksContext>;
}
