import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Card, CardHeader } from '@/components/Layout';
import { DraggableEntry } from './EntryLink';

/** The posts being written, the latest first, each to be dragged to its day. */
export function Drafts({ locale }: { locale: 'ar' | 'en' | undefined }) {
  const { t } = useTranslation();
  const query = { state: 'draft', limit: 12, ...(locale ? { locale } : {}) } as const;
  const q = useQuery({
    queryKey: [...keys.cms.posts, 'calendar', query],
    queryFn: () => api.cms.posts.list(query),
  });
  if (!q.data) return null;
  const drafts = q.data.data;
  return (
    // On a phone there is no grid to drag them to: their own pages set their day.
    <Card className="hidden md:block" aria-labelledby="calendar-drafts">
      <CardHeader id="calendar-drafts" title={t('cms.calendar.drafts')} />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <p className="text-[13.5px] text-muted">
          {t(drafts.length ? 'cms.calendar.draftsHint' : 'cms.calendar.noDrafts')}
        </p>
        <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {drafts.map(({ id, title }) => (
            <li key={id}>
              <DraggableEntry entry={{ kind: 'post', id, title, state: 'draft', at: null }} />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
