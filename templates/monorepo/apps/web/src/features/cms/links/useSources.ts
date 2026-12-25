import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { sourcesKey } from './queries';

/** How many places a link is in are named; the rest are counted. */
const SHOWN = 5;

/** What leads to an address of the site: the menus, the buttons, the pages and posts with a link to it. */
export const useSources = (path: string) =>
  useQuery({
    queryKey: sourcesKey(path),
    queryFn: () => api.cms.links.sources({ path, limit: SHOWN }),
  });
