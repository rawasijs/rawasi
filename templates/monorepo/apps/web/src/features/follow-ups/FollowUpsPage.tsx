import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { FollowUp, UpdateFollowUp } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ContactLinks } from '@/components/Contact';
import { RecordsPage } from '@/components/records/RecordsPage';
import type { Source } from '@/components/records/types';
import { useToast } from '@/components/useToast';
import { errorMessage } from '@/lib/errors';
import { Assignee, DueOn } from './FollowUpState';
import { kindOf } from './kinds';
import { useChangeFollowUp, useFollowUpCounts } from './useFollowUp';

type Row = FollowUp & { id: string };

const STATUSES = ['now', 'coming', 'unplanned', 'done'] as const;

const source: Source<Row> = {
  list: async (query) => {
    const page = await api.followUps.list(query);
    return { ...page, data: page.data.map((f) => ({ ...f, id: `${f.entityType}/${f.entityId}` })) };
  },
};

/**
 * Everyone the team goes back to, whatever they came by: today's and the late first, and each
 * finished with from its row.
 */
export function FollowUpsPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params] = useSearchParams();
  const counts = useFollowUpCounts(params.get('assignee') ?? 'all');
  const late = counts.data?.late;
  const status = STATUSES.find((s) => s === params.get('status')) ?? 'now';
  const nameOf = (f: Row) => f.subject?.name ?? t('followUps.gone');
  return (
    <RecordsPage<Row>
      resource="follow-ups"
      queryKey={[...keys.followUps, 'list']}
      source={source}
      to={(f) => (f.subject ? f.page : undefined)}
      title={t('followUps.title')}
      subtitle={t('followUps.subtitle')}
      empty={t(`followUps.empty.${status}`)}
      icon="check"
      searchPlaceholder={t('followUps.searchPlaceholder')}
      filters={[
        {
          kind: 'tiles',
          key: 'status',
          label: t('followUps.when'),
          ...{ usual: 'now', searched: 'any' },
          options: STATUSES.map((s) => ({
            value: s,
            label: t(`followUps.statuses.${s}`),
            count: s === 'done' ? null : counts.data?.[s],
            alert: s === 'now' && late ? t('followUps.lateOnes', { count: late }) : undefined,
          })),
        },
        {
          kind: 'lookup',
          key: 'assignee',
          label: t('followUps.assignee'),
          all: t('followUps.whose.all'),
          resource: 'follow-ups',
          read: (q) => api.followUps.assignees(q),
          quick: {
            options: [
              { value: 'me', label: t('followUps.whose.me') },
              { value: 'none', label: t('followUps.nobody') },
            ],
            other: t('followUps.whose.other'),
          },
        },
      ]}
      lead={{
        label: t('followUps.who'),
        title: nameOf,
        note: (f) => {
          const { name } = kindOf(f.entityType);
          return name && t(name);
        },
        icon: (f) => kindOf(f.entityType).icon,
      }}
      columns={[
        {
          key: 'about',
          label: t('followUps.about'),
          className: 'wrap text-muted',
          cell: (f) => <span className="line-clamp-2">{f.subject?.about ?? '—'}</span>,
        },
        {
          key: 'assignee',
          label: t('followUps.assignee'),
          cell: (f) => <Assignee assignee={f.assignee} />,
        },
        { key: 'when', label: t('followUps.when'), cell: (f) => <DueOn state={f} /> },
        {
          key: 'contact',
          label: t('followUps.contact'),
          phone: 'bare',
          cell: (f) =>
            f.subject && (
              <ContactLinks
                compact
                name={f.subject.name}
                phone={f.subject.phone}
                email={f.subject.email}
              />
            ),
        },
      ]}
      extra={(f) => can('follow-ups:update') && <FinishButton row={f} name={nameOf(f)} />}
    />
  );
}

/** Finished with, or open again, in one press; what one press did may be taken back. */
function FinishButton({ row, name }: { row: Row; name: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const change = useChangeFollowUp();
  const { entityType, entityId, doneAt, dueOn } = row;
  // Told of even once its row has left the list, which finishing with it does.
  const save = (body: UpdateFollowUp, said: () => void) =>
    void change
      .mutateAsync({ record: { entityType, entityId }, ...body })
      .then(said, (error: unknown) => toast(errorMessage(error)));
  const opened = () => toast(t('followUps.openOf', { name }));
  const reopen = () => save({ done: false }, opened);
  const finish = () =>
    save({ done: true }, () =>
      // Back as it was: a day gone by would be lost to it otherwise.
      toast(t('followUps.doneOf', { name }), () => save({ done: false, dueOn }, opened)),
    );
  return (
    <Button
      variant="secondary"
      icon={doneAt ? 'undo' : 'check'}
      className="px-3"
      busy={change.isPending}
      aria-label={t(doneAt ? 'followUps.reopenOf' : 'followUps.finishOf', { name })}
      onClick={doneAt ? reopen : finish}
    >
      {t(doneAt ? 'followUps.reopen' : 'followUps.finishRow')}
    </Button>
  );
}
