import { Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { FollowedRecordsService } from '../followed-records.service';
import type { FollowUpRow } from '../interfaces/follow-ups.repository.interface';
import { dayAt } from '../state';
import { followUps, NOW, prisma, row } from './fixtures';

const recordsWith = (first: FollowUpRow | null) => {
  const { repo, story, port } = followUps(first);
  return { records: new FollowedRecordsService(port, prisma, () => NOW), repo, story };
};

describe('FollowedRecordsService', () => {
  it('hands a record to the team, once, and again after it was finished with', async () => {
    const { records, repo, story } = recordsWith(null);
    await records.opened('bookings', 'b1');
    expect(repo.open).toHaveBeenCalledWith('bookings', 'b1');
    expect(story).toEqual([]);

    const again = recordsWith(row({ doneAt: NOW, dueOn: dayAt('2026-12-01') }));
    await again.records.opened('bookings', 'b1');
    expect(again.repo.update).toHaveBeenCalledWith('f1', { doneAt: null, dueOn: null }, {});
    // Said by the app, not by a person.
    expect(again.story).toEqual([{ kind: 'reopened', authorId: null }]);
  });

  it('finishes with a record, and makes nothing for one nobody followed', async () => {
    const { records, story } = recordsWith(row());
    await records.closed('bookings', 'b1');
    await records.closed('bookings', 'b1');
    expect(story).toEqual([{ kind: 'done', authorId: null }]);

    const none = recordsWith(null);
    await none.records.closed('bookings', 'b1');
    expect(none.repo.open).not.toHaveBeenCalled();
    expect(none.repo.update).not.toHaveBeenCalled();
  });

  it('forgets a record that was deleted', async () => {
    const { records, repo } = recordsWith(row());
    await records.removed('bookings', 'b1');
    expect(repo.remove).toHaveBeenCalledWith('bookings', 'b1');
  });

  it('never fails whoever called it', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { records, repo } = recordsWith(null);
    repo.open.mockRejectedValue(new Error('the database is away'));
    await expect(records.opened('bookings', 'b1')).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});
