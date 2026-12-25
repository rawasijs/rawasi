import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/keys';

/** How many places are named; the rest are counted. */
const SHOWN = 5;

/** Where the site shows a file: the identity, films, pages and posts. */
export const useUses = (id: string) =>
  useQuery({
    queryKey: [...keys.cms.media, id, 'uses'],
    queryFn: () => api.cms.media.uses(id, { limit: SHOWN }),
    // It decides whether the file may go: as it is now, not half a minute ago.
    staleTime: 0,
  });
