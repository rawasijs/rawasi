import { describe, expect, it } from 'vitest';
import { decide } from '../decide';

/** Riyadh's 16 December, from the evening before in UTC. */
const NOW = new Date('2026-12-15T22:00:00Z');
const sara = { id: 'u1', name: 'سارة', isActive: true };
const waiting = { assignee: sara, dueOn: '2026-12-20', doneAt: null };
const done = { ...waiting, doneAt: new Date('2026-12-14T09:00:00Z') };

describe('decide', () => {
  it('writes what changed, and tells it in the order it is read', () => {
    expect(decide(waiting, { assigneeId: 'u2', dueOn: '2026-12-18' }, NOW)).toEqual({
      changes: { assigneeId: 'u2', dueOn: '2026-12-18' },
      story: [
        { kind: 'assigned', personId: 'u2' },
        { kind: 'planned', day: '2026-12-18' },
      ],
    });
    expect(decide(waiting, { assigneeId: null, dueOn: null }, NOW)).toEqual({
      changes: { assigneeId: null, dueOn: null },
      story: [{ kind: 'unassigned' }, { kind: 'unplanned' }],
    });
  });

  it('neither writes nor tells what is so already', () => {
    const nothing = { changes: {}, story: [] };
    expect(decide(waiting, {}, NOW)).toEqual(nothing);
    expect(decide(waiting, { assigneeId: 'u1', dueOn: '2026-12-20', done: false }, NOW)).toEqual(
      nothing,
    );
    expect(decide(done, { done: true, assigneeId: 'u1' }, NOW)).toEqual(nothing);
    const nobodys = { assignee: null, dueOn: null, doneAt: null };
    expect(decide(nobodys, { assigneeId: null, dueOn: null }, NOW)).toEqual(nothing);
  });

  it('is finished with, and opened again', () => {
    expect(decide(waiting, { done: true }, NOW)).toEqual({
      changes: { doneAt: NOW },
      story: [{ kind: 'done' }],
    });
    expect(decide(done, { done: false }, NOW)).toEqual({
      changes: { doneAt: null },
      story: [{ kind: 'reopened' }],
    });
  });

  it('opens again what is given a new day, and only then', () => {
    expect(decide(done, { dueOn: '2026-12-22' }, NOW)).toEqual({
      changes: { dueOn: '2026-12-22', doneAt: null },
      story: [{ kind: 'planned', day: '2026-12-22' }, { kind: 'reopened' }],
    });
    // Whoever it is given to, or its day taken away: it stays finished with.
    expect(decide(done, { assigneeId: 'u2' }, NOW).changes).toEqual({ assigneeId: 'u2' });
    expect(decide(done, { dueOn: null }, NOW).changes).toEqual({ dueOn: null });
    // Set and finished with at once.
    expect(decide(done, { dueOn: '2026-12-22', done: true }, NOW).changes).toEqual({
      dueOn: '2026-12-22',
    });
  });

  it('does not come back late: a day gone by goes with it', () => {
    const past = { ...done, dueOn: '2026-12-15' };
    expect(decide(past, { done: false }, NOW).changes).toEqual({ doneAt: null, dueOn: null });
    const today = { ...done, dueOn: '2026-12-16' };
    expect(decide(today, { done: false }, NOW).changes).toEqual({ doneAt: null });
  });
});
