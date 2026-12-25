import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { FollowedRecord, FollowUp, LookupRow, UpdateFollowUp } from '@starter/api-types';
import { today } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Combobox } from '@/components/Combobox';
import { Facts } from '@/components/Facts';
import { Input } from '@/components/Field';
import { labelOf, queryOf } from '@/components/records/lookup';
import { AsideCard } from '@/components/records/RecordPage';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';
import { quickDays } from './days';
import { Assignee, DueOn } from './FollowUpState';
import { useChangeFollowUp, useFollowUp } from './useFollowUp';

/**
 * Who goes back to a record and when, beside it on its page: each choice is saved as it is made.
 * Someone who may only look reads it; someone who may not follow up does not see it.
 */
export function FollowUpCard({ record }: { record: FollowedRecord }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const may = can('follow-ups:view');
  const q = useFollowUp(record, may);
  if (!may) return null;
  const state = q.data;
  return (
    <AsideCard
      title={t('followUps.card')}
      mark={
        state?.doneAt ? (
          <Chip tone="stone">{t('followUps.statuses.done')}</Chip>
        ) : (
          state?.isLate && <Chip tone="danger">{t('followUps.isLate')}</Chip>
        )
      }
    >
      {q.isPending ? (
        <Skeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : can('follow-ups:update') ? (
        <Decide record={record} state={q.data} />
      ) : (
        <Facts
          facts={[
            [t('followUps.assignee'), <Assignee key="who" assignee={q.data.assignee} />],
            [t('followUps.when'), <DueOn key="when" state={q.data} />],
          ]}
        />
      )}
    </AsideCard>
  );
}

function Decide({ record, state }: { record: FollowedRecord; state: FollowUp }) {
  const { t } = useTranslation();
  const { user } = useSession();
  const toast = useToast();
  const change = useChangeFollowUp();
  const save = (body: UpdateFollowUp) => change.mutate({ record, ...body });
  const { assignee, dueOn } = state;

  if (state.doneAt)
    return (
      <>
        <Facts
          facts={[
            [t('followUps.assignee'), <Assignee key="who" assignee={assignee} />],
            [t('followUps.when'), <DueOn key="when" state={state} />],
          ]}
        />
        <Button
          variant="secondary"
          icon="undo"
          busy={change.isPending}
          onClick={() => save({ done: false })}
        >
          {t('followUps.reopen')}
        </Button>
        <FormError error={change.error} />
      </>
    );
  return (
    <fieldset disabled={change.isPending} className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col items-stretch gap-1.5">
        <Combobox<LookupRow>
          label={t('followUps.assignee')}
          value={assignee?.id ?? null}
          valueLabel={assignee?.name}
          placeholder={t('followUps.nobody')}
          searchPlaceholder={t('common.searchPlaceholder')}
          error={assignee && !assignee.isActive ? t('followUps.giveIt') : undefined}
          none={
            assignee
              ? { label: t('followUps.nobody'), onPick: () => save({ assigneeId: null }) }
              : undefined
          }
          onChange={(p) => save({ assigneeId: p.id })}
          fetchPage={(q) =>
            api.followUps.assignees({ ...queryOf(q), entityType: record.entityType })
          }
          getId={(p) => p.id}
          render={(p) => ({ primary: labelOf(p) })}
        />
        {user && assignee?.id !== user.id && (
          <Button
            variant="ghost"
            icon="user"
            className="self-start text-brand"
            onClick={() => save({ assigneeId: user.id })}
          >
            {t('followUps.take')}
          </Button>
        )}
      </div>
      <Day dueOn={dueOn} onPick={(day) => save({ dueOn: day })} />
      <Button
        variant="outline"
        icon="check"
        onClick={() =>
          change.mutate(
            { record, done: true },
            {
              onSuccess: () =>
                // The same day as before, or a late one would lose it.
                toast(t('followUps.doneNow'), () => save({ done: false, dueOn })),
            },
          )
        }
      >
        {t('followUps.finish')}
      </Button>
      <FormError error={change.error} />
    </fieldset>
  );
}

/** The day: one of those most chosen, saved with a press, or another that is then set. */
function Day({ dueOn, onPick }: { dueOn: string | null; onPick: (day: string | null) => void }) {
  const { t } = useTranslation();
  const now = today();
  const [typed, setTyped] = useState<string | null>(null);
  const other = typed ?? dueOn ?? '';
  const pick = (day: string | null) => {
    setTyped(null);
    onPick(day);
  };
  const days = [
    ...quickDays(now).map(({ key, day }) => ({ day, label: t(`followUps.quick.${key}`) })),
    { day: null, label: t('followUps.noDay') },
  ];
  return (
    <div role="group" aria-label={t('followUps.when')} className="flex min-w-0 flex-col gap-2">
      <span aria-hidden="true" className="text-[13px] font-medium text-ink-2">
        {t('followUps.when')}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {days.map(({ day, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={day === dueOn}
            onClick={() => day !== dueOn && pick(day)}
            className={`min-h-10 rounded-full border px-3 text-[13.5px] font-medium ${day === dueOn ? 'border-brand bg-brand-soft text-brand' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken'}`}
          >
            {label}
          </button>
        ))}
      </span>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (other) pick(other);
        }}
      >
        <Input
          type="date"
          aria-label={t('followUps.otherDay')}
          min={now}
          value={other}
          onChange={(e) => setTyped(e.target.value)}
        />
        {/* A date is typed part by part: it is set when it is whole, not at each of them. */}
        {typed && typed !== dueOn && (
          <Button type="submit" variant="secondary" disabled={typed < now}>
            {t('followUps.setDay')}
          </Button>
        )}
      </form>
    </div>
  );
}
