import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ChecklistKey } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';

/** Where each is done, and who may do it. */
const PLACES: Record<ChecklistKey, { to: string; permission: string }> = {
  logo: { to: '/cms/look?tab=logos', permission: 'cms-settings:update' },
  home: { to: '/cms/pages', permission: 'cms-pages:view' },
  menu: { to: '/cms/menus', permission: 'cms-menus:view' },
  contact: { to: '/cms/settings', permission: 'cms-settings:view' },
  whatsapp: { to: '/cms/settings', permission: 'cms-settings:view' },
  social: { to: '/cms/settings', permission: 'cms-settings:view' },
  links: { to: '/cms/seo?tab=health', permission: 'cms-pages:view' },
  english: { to: '/cms/pages?locale=ar', permission: 'cms-pages:view' },
  analytics: { to: '/cms/seo?tab=settings', permission: 'cms-settings:view' },
};

/** What the site still lacks to look finished, each with where to add it; gone once nothing is left. */
export function ChecklistCard() {
  const { t } = useTranslation();
  const { can } = useCan();
  // Asked at every visit: what it lacked was just added on another page.
  const q = useQuery({ queryKey: keys.cms.checklist, queryFn: api.cms.checklist, staleTime: 0 });
  const items = (q.data?.items ?? []).filter((i) => can(PLACES[i.key].permission));
  const left = items.filter((i) => i.left > 0);
  if (left.length === 0) return null;
  const done = items.length - left.length;
  return (
    <Card aria-label={t('home.checklist.title')} className="overflow-hidden">
      <CardHeader
        title={t('home.checklist.title')}
        aside={
          <span className="num text-sm text-muted">
            {t('home.checklist.done', { done, all: items.length })}
          </span>
        }
      />
      <div className="px-4 pb-3.5">
        <div
          role="progressbar"
          aria-label={t('home.checklist.title')}
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={done}
          className="h-1.5 overflow-hidden rounded-full bg-sunken"
        >
          <div
            className="h-full rounded-full bg-brand"
            style={{ width: `${(done / items.length) * 100}%` }}
          />
        </div>
      </div>
      <ul>
        {left.map((i) => (
          <li key={i.key} className="border-t border-line-soft">
            <Link
              to={PLACES[i.key].to}
              className="flex min-h-12 items-center gap-3 px-4 py-2 text-ink no-underline hover:bg-sunken"
            >
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full border-2 border-line-strong"
              />
              <span className="min-w-0 flex-1">
                {t(`home.checklist.items.${i.key}`, { count: i.left })}
              </span>
              <Icon name="forward" size={16} className="shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
