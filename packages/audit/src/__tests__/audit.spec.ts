import { describe, expect, it, vi } from 'vitest';
import { diffChanges, REDACTED, redactSnapshot } from '../diff';
import { AuditRecorder, retentionCutoff, type AuditEntry } from '../recorder';

describe('diffChanges', () => {
  it('lists changed fields only, sorted, with dates normalized', () => {
    expect(
      diffChanges(
        {
          title: 'A',
          status: 'open',
          due: new Date('2026-01-01T00:00:00Z'),
          updatedAt: 1,
          tags: ['x'],
        },
        {
          title: 'A',
          status: 'done',
          due: new Date('2026-01-02T00:00:00Z'),
          updatedAt: 2,
          tags: ['x'],
        },
      ),
    ).toEqual([
      { field: 'due', from: '2026-01-01T00:00:00.000Z', to: '2026-01-02T00:00:00.000Z' },
      { field: 'status', from: 'open', to: 'done' },
    ]);
  });
  it('treats a missing field as null', () => {
    expect(diffChanges({}, { notes: 'hi' })).toEqual([{ field: 'notes', from: null, to: 'hi' }]);
    expect(diffChanges({ notes: undefined }, { notes: null })).toEqual([]);
  });
  it('hides secrets always and project-redacted fields when asked', () => {
    expect(
      diffChanges(
        { passwordHash: 'a', phone: '1', name: 'x' },
        { passwordHash: 'b', phone: '2', name: 'y' },
        { redact: ['phone'] },
      ),
    ).toEqual([
      { field: 'name', from: 'x', to: 'y' },
      { field: 'passwordHash', from: REDACTED, to: REDACTED },
      { field: 'phone', from: REDACTED, to: REDACTED },
    ]);
  });
  it('ignores fields when asked and compares nested values', () => {
    expect(
      diffChanges({ meta: { a: 1 }, seen: 1 }, { meta: { a: 1 }, seen: 2 }, { ignore: ['seen'] }),
    ).toEqual([]);
  });
  it('redacts snapshots', () => {
    expect(redactSnapshot({ id: '1', apiKey: 'k', email: 'e' }, { redact: ['email'] })).toEqual({
      id: '1',
      apiKey: REDACTED,
      email: REDACTED,
    });
  });
});

describe('AuditRecorder', () => {
  const now = new Date('2026-12-14T00:00:00Z');
  const make = () => {
    const insert = vi
      .fn<(entries: readonly AuditEntry[], tx?: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    const recorder = new AuditRecorder<string>({
      store: { insert },
      context: () => ({ actor: { type: 'user', id: 'u1' }, requestId: 'r1' }),
      rules: { customer: { redact: ['phone'] } },
      now: () => now,
    });
    return { recorder, insert };
  };

  it('records an update with the actor and request from the context, in the transaction', async () => {
    const { recorder, insert } = make();
    const entry = await recorder.record(
      {
        entityType: 'Task',
        entityId: 't1',
        action: 'updated',
        before: { s: 'a' },
        after: { s: 'b' },
      },
      'tx1',
    );
    expect(entry).toMatchObject({
      entityType: 'task',
      actor: { type: 'user', id: 'u1' },
      requestId: 'r1',
      changes: [{ field: 's', from: 'a', to: 'b' }],
      at: now,
    });
    expect(insert).toHaveBeenCalledWith([entry], 'tx1');
  });
  it('writes nothing for an update that changed nothing', async () => {
    const { recorder, insert } = make();
    expect(
      await recorder.record({
        entityType: 'task',
        entityId: 't1',
        action: 'updated',
        before: { s: 'a', updatedAt: 1 },
        after: { s: 'a', updatedAt: 2 },
      }),
    ).toBeNull();
    expect(insert).not.toHaveBeenCalled();
  });
  it('keeps a redacted snapshot of what was created or deleted', async () => {
    const { recorder } = make();
    const e = await recorder.record({
      entityType: 'customer',
      entityId: 'c1',
      action: 'deleted',
      before: { name: 'Sara', phone: '055' },
    });
    expect(e?.snapshot).toEqual({ name: 'Sara', phone: REDACTED });
  });
  it('falls back to the system actor and lets a job name itself', async () => {
    const recorder = new AuditRecorder({ store: { insert: vi.fn().mockResolvedValue(undefined) } });
    expect(
      (await recorder.record({ entityType: 'x', entityId: '1', action: 'created', after: {} }))
        ?.actor,
    ).toEqual({ type: 'system', id: 'system' });
    expect(
      (
        await recorder.record({
          entityType: 'x',
          entityId: '1',
          action: 'created',
          after: {},
          actor: { type: 'system', id: 'nightly-sync' },
        })
      )?.actor.id,
    ).toBe('nightly-sync');
  });
  it('records many in one write', async () => {
    const { recorder, insert } = make();
    await recorder.recordMany([
      { entityType: 'task', entityId: '1', action: 'deleted', before: { a: 1 } },
      { entityType: 'task', entityId: '2', action: 'updated', before: { a: 1 }, after: { a: 1 } },
    ]);
    expect(insert.mock.calls[0]?.[0]).toHaveLength(1);
  });
  it('computes the retention cutoff', () => {
    expect(retentionCutoff(30, now).toISOString()).toBe('2026-11-14T00:00:00.000Z');
  });
});
