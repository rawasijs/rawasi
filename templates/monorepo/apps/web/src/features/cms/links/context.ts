import { createContext, useContext } from 'react';
import { sitePathOf } from '@rawasi/cms';
import { useQuery } from '@tanstack/react-query';
import type { LinkTarget } from '@starter/api-types';
import { api } from '@/api/client';
import { targetKey } from './queries';

/** A part of the page being built: a link may move the page to it. */
export interface PagePlace {
  id: string;
  name: string;
  /** Its first words: two sections may be of one kind. */
  gist: string;
  /** Its name in a link (`#الأسعار`); null until one is given. */
  anchor: string | null;
  /** Offered to be picked: not the part the link is in, nor a heading, named after its words. */
  offered: boolean;
}

export interface LinksHere {
  /** The language of what holds the links: whose pages are offered first. */
  locale: 'ar' | 'en';
  /** What they open, by path, as the API said it with what it read. */
  targets: ReadonlyMap<string, LinkTarget>;
  /** The parts of the page itself, in the page builder; none anywhere else. */
  places: readonly PagePlace[] | null;
  /** The name a part has in links, given to it now when it has none. */
  anchorOf: (id: string) => string;
}

export const LinksContext = createContext<LinksHere>({
  locale: 'ar',
  targets: new Map(),
  places: null,
  anchorOf: () => '',
});
export const useLinksHere = () => useContext(LinksContext);

/**
 * What a link opens on the site, and whether visitors find it; null for one that leaves the site,
 * undefined while it is being asked. What came with the page is not asked for again.
 */
export function useLinkTarget(href: string): LinkTarget | null | undefined {
  const path = sitePathOf(href);
  const known = useLinksHere().targets.get(path ?? '');
  const asked = useQuery({
    queryKey: targetKey(path),
    queryFn: () => api.cms.links.target(path!),
    enabled: path !== null && !known,
    staleTime: 60_000,
  });
  return path === null ? null : (known ?? asked.data);
}
