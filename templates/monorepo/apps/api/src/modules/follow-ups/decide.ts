import { businessToday } from '@rawasi/shared';
import type { FollowUpEntryKind, FollowUpStateDto, UpdateFollowUpDto } from './dto/follow-up.dto';

/** What a change writes on the follow-up itself. */
export interface FollowUpChanges {
  assigneeId?: string | null;
  dueOn?: string | null;
  doneAt?: Date | null;
}

/** A line of the story, before who wrote it. */
export interface StoryLine {
  kind: FollowUpEntryKind;
  body?: string;
  personId?: string;
  day?: string;
}

/**
 * What someone's change comes to: what is written, and what the story says of it. Nothing that is
 * the same already is written or told. A day set on what was finished with opens it again; what is
 * opened again with a day gone by loses that day, or it would come back late.
 */
export function decide(
  before: Pick<FollowUpStateDto, 'assignee' | 'dueOn' | 'doneAt'>,
  asked: UpdateFollowUpDto,
  now: Date,
): { changes: FollowUpChanges; story: StoryLine[] } {
  const changes: FollowUpChanges = {};
  const story: StoryLine[] = [];
  const { assigneeId, dueOn } = asked;

  if (assigneeId !== undefined && assigneeId !== (before.assignee?.id ?? null)) {
    changes.assigneeId = assigneeId;
    story.push(assigneeId ? { kind: 'assigned', personId: assigneeId } : { kind: 'unassigned' });
  }
  if (dueOn !== undefined && dueOn !== before.dueOn) {
    changes.dueOn = dueOn;
    story.push(dueOn ? { kind: 'planned', day: dueOn } : { kind: 'unplanned' });
  }
  const wasDone = before.doneAt !== null;
  const isDone = asked.done ?? (wasDone && !dueOn);
  if (isDone !== wasDone) {
    changes.doneAt = isDone ? now : null;
    story.push({ kind: isDone ? 'done' : 'reopened' });
    if (!isDone && dueOn === undefined && before.dueOn && before.dueOn < businessToday(now))
      changes.dueOn = null;
  }
  return { changes, story };
}
