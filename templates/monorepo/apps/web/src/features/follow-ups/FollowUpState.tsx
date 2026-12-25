import { useTranslation } from 'react-i18next';
import type { FollowUpState } from '@starter/api-types';
import { ago, nearDay } from '@starter/shared';
import { Icon } from '@/components/Icon';

/** When someone goes back to it: what is late says so in words, not by its colour alone. */
export function DueOn({ state }: { state: Omit<FollowUpState, 'assignee'> }) {
  const { t } = useTranslation();
  if (state.doneAt)
    return (
      <span className="inline-flex items-center gap-1 text-muted">
        <Icon name="check" size={15} className="shrink-0" />
        {t('followUps.finished', { when: ago(state.doneAt) })}
      </span>
    );
  if (!state.dueOn) return <span className="text-faint">{t('followUps.noDay')}</span>;
  const day = nearDay(state.dueOn);
  return state.isLate ? (
    <span className="inline-flex items-center gap-1 font-medium text-danger">
      <Icon name="alert" size={15} className="shrink-0" />
      {t('followUps.late', { day })}
    </span>
  ) : (
    <span>{day}</span>
  );
}

/** Who goes back to it, or that nobody does; someone who left is named with that. */
export function Assignee({ assignee }: Pick<FollowUpState, 'assignee'>) {
  const { t } = useTranslation();
  if (!assignee) return <span className="text-faint">{t('followUps.nobody')}</span>;
  return (
    <span>
      <bdi>{assignee.name}</bdi>
      {!assignee.isActive && (
        <span className="block text-[12.5px] text-danger">{t('followUps.stopped')}</span>
      )}
    </span>
  );
}

/** Both in one cell of a record's own list; nothing yet for one nobody has done anything about. */
export function FollowUpCell({ state }: { state: FollowUpState | null }) {
  if (!state) return '—';
  return (
    <span className="flex flex-col">
      <Assignee assignee={state.assignee} />
      <span className="text-[12.5px] text-muted">
        <DueOn state={state} />
      </span>
    </span>
  );
}
