// rawasi:feature organizations|cms|invoicing
import { useCan } from '@rawasi/react-hooks';
import { useQueries } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:end organizations|cms|invoicing
import type { ParseKeys } from 'i18next';

export interface Figure {
  /** Its words: under `home.figures` in the strings. */
  name: ParseKeys;
  to: string;
  /** Undefined until it is in. */
  value?: number;
}
// rawasi:feature organizations|cms|invoicing

/** Counts, each from the total of its list (one row asked for). Add the project's own. */
const FIGURES: {
  name: ParseKeys;
  to: string;
  permission: string;
  queryKey: readonly unknown[];
  load: () => Promise<{ meta: { total: number } }>;
}[] = [
  // rawasi:feature organizations
  {
    name: 'home.figures.people',
    to: '/members',
    permission: 'members:view',
    queryKey: [...keys.members, { limit: 1 }],
    load: () => api.members.list({ limit: 1 }),
  },
  {
    name: 'home.figures.teams',
    to: '/teams',
    permission: 'teams:view',
    queryKey: [...keys.teams, { limit: 1 }],
    load: () => api.teams.list({ limit: 1 }),
  },
  // rawasi:end organizations
  // rawasi:feature invoicing
  {
    name: 'home.figures.invoices',
    to: '/invoicing?status=issued',
    permission: 'invoicing-invoices:view',
    queryKey: [...keys.invoicing, 'list', { status: 'issued', limit: 1 }],
    load: () => api.invoicing.list({ status: 'issued', limit: 1 }),
  },
  // rawasi:end invoicing
  // rawasi:feature cms
  {
    name: 'home.figures.posts',
    to: '/cms/posts?state=published',
    permission: 'cms-posts:view',
    queryKey: [...keys.cms.posts, { state: 'published', limit: 1 }],
    load: () => api.cms.posts.list({ state: 'published', limit: 1 }),
  },
  // rawasi:end cms
];
// rawasi:end organizations|cms|invoicing

export function useFigures(): Figure[] {
  // rawasi:feature organizations|cms|invoicing
  const { can } = useCan();
  const open = FIGURES.filter((f) => can(f.permission));
  const results = useQueries({
    queries: open.map((f) => ({ queryKey: f.queryKey, queryFn: f.load })),
  });
  const figures = open.map((f, i) => ({
    name: f.name,
    to: f.to,
    value: results[i]?.data?.meta.total,
  }));
  if (figures.length > 0) return figures;
  // rawasi:end organizations|cms|invoicing
  return [];
}
