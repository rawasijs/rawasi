import { businessToday } from '@rawasi/shared';
import type { FollowUpStateDto } from './dto/follow-up.dto';

/** A civil day (`2027-01-15`, as it is in Riyadh) as the database keeps it, and back. */
export const dayAt = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
export const dayIn = (date: Date): string => date.toISOString().slice(0, 10);

/** What is read of a follow-up wherever it is shown: in its own list, or beside its record. */
export const FOLLOW_UP_STATE = {
  assignee: { select: { id: true, name: true, isActive: true } },
  dueOn: true,
  doneAt: true,
} as const;

export interface FollowUpStateRow {
  assignee: { id: string; name: string; isActive: boolean } | null;
  dueOn: Date | null;
  doneAt: Date | null;
}

/** Who goes back to a record, and when: late once its day has gone by. */
export function followUpState(row: FollowUpStateRow, now: Date): FollowUpStateDto {
  const dueOn = row.dueOn && dayIn(row.dueOn);
  return {
    assignee: row.assignee,
    dueOn,
    isLate: row.doneAt === null && dueOn !== null && dueOn < businessToday(now),
    doneAt: row.doneAt,
  };
}
