import type { QueryClient } from '@tanstack/react-query';
import { keys } from '@/api/keys';

/** What is at an address of the site. */
export const targetKey = (path: string | null) => [...keys.cms.links, 'target', path];
/** What leads to an address. */
export const sourcesKey = (path: string) => [...keys.cms.links, 'sources', path];
/** The links that open nothing. */
export const brokenKey = [...keys.cms.links, 'broken'];

/** After a save that moved links and no page: what leads where, never what the pages are. */
export function refreshSources(client: QueryClient) {
  void client.invalidateQueries({ queryKey: [...keys.cms.links, 'sources'] });
  void client.invalidateQueries({ queryKey: brokenKey });
}
