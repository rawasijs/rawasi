import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/keys';

/** The site as the public sees it in a language: its name, logo, look and search settings. */
export const useSite = (locale: 'ar' | 'en' = 'ar') =>
  useQuery({
    queryKey: [...keys.cms.site, locale],
    queryFn: () => api.site.details({ locale }),
    staleTime: 60_000,
  });

/** The section types pages are built from, and where the site is. */
export const useSections = () =>
  useQuery({ queryKey: keys.cms.sections, queryFn: api.cms.sections, staleTime: Infinity });
