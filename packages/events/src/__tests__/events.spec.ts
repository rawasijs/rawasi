import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../bus';
import { newOutboxEvent, relayOutbox, type OutboxEvent, type OutboxStore } from '../outbox';

type Events = { 'task.created': { id: string }; 'task.deleted': { id: string } };

describe('EventBus', () => {
  it('runs every handler of an event with its payload', async () => {
    const bus = new EventBus<Events>();
    const a = vi.fn();
    const b = vi.fn();
    bus.on('task.created', a);
    bus.on('task.created', b);
    bus.on('task.deleted', vi.fn());
    await bus.emit('task.created', { id: 't1' });
    expect(a).toHaveBeenCalledWith({ id: 't1' });
    expect(b).toHaveBeenCalledWith({ id: 't1' });
  });
  it('isolates a failing handler and reports it', async () => {
    const onError = vi.fn();
    const bus = new EventBus<Events>(onError);
    const ok = vi.fn();
    bus.on(
      'task.created',
      () => {
        throw new Error('boom');
      },
      'notify',
    );
    bus.on('task.created', ok);
    const failures = await bus.emit('task.created', { id: 't1' });
    expect(ok).toHaveBeenCalled();
    expect(failures).toEqual([
      expect.objectContaining({ event: 'task.created', handler: 'notify' }),
    ]);
    expect(onError).toHaveBeenCalledTimes(1);
  });
  it('removes a handler', async () => {
    const bus = new EventBus<Events>();
    const h = vi.fn();
    const off = bus.on('task.created', h);
    off();
    await bus.emit('task.created', { id: 'x' });
    expect(h).not.toHaveBeenCalled();
    expect(bus.listenerCount('task.created')).toBe(0);
  });
});

class MemoryOutbox implements OutboxStore {
  rows: OutboxEvent[] = [];
  insert(events: readonly OutboxEvent[]) {
    this.rows.push(...events.map((e) => ({ ...e })));
    return Promise.resolve();
  }
  claimDue(limit: number, now: Date) {
    return Promise.resolve(
      this.rows
        .filter((r) => r.status === 'pending' && r.nextAttemptAt && r.nextAttemptAt <= now)
        .slice(0, limit),
    );
  }
  markPublished(id: string) {
    const r = this.rows.find((x) => x.id === id)!;
    r.status = 'published';
    r.nextAttemptAt = null;
    return Promise.resolve();
  }
  markFailed(
    id: string,
    u: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'pending' | 'dead';
      lastError: string;
    },
  ) {
    Object.assign(
      this.rows.find((x) => x.id === id)!,
      u,
    );
    return Promise.resolve();
  }
}

describe('outbox', () => {
  const t0 = new Date('2026-12-14T00:00:00Z');
  it('publishes due events once', async () => {
    const store = new MemoryOutbox();
    await store.insert([
      newOutboxEvent('task.created', { id: 't1' }, { now: t0, aggregateId: 't1' }),
    ]);
    const publish = vi.fn().mockResolvedValue(undefined);
    expect(await relayOutbox({ store, publish, now: () => t0 })).toEqual({
      published: 1,
      failed: 0,
      dead: 0,
    });
    expect(await relayOutbox({ store, publish, now: () => t0 })).toEqual({
      published: 0,
      failed: 0,
      dead: 0,
    });
    expect(publish).toHaveBeenCalledTimes(1);
  });
  it('backs off after a failure, then marks dead after the last try', async () => {
    const store = new MemoryOutbox();
    await store.insert([newOutboxEvent('x', {}, { now: t0 })]);
    const publish = vi.fn().mockRejectedValue(new Error('queue down'));
    expect(await relayOutbox({ store, publish, now: () => t0, maxAttempts: 2 })).toEqual({
      published: 0,
      failed: 1,
      dead: 0,
    });
    expect(store.rows[0]).toMatchObject({
      attempts: 1,
      nextAttemptAt: new Date(t0.getTime() + 2000),
      lastError: 'queue down',
    });
    expect(await relayOutbox({ store, publish, now: () => t0, maxAttempts: 2 })).toEqual({
      published: 0,
      failed: 0,
      dead: 0,
    });
    const later = new Date(t0.getTime() + 5000);
    expect(await relayOutbox({ store, publish, now: () => later, maxAttempts: 2 })).toEqual({
      published: 0,
      failed: 0,
      dead: 1,
    });
    expect(store.rows[0]?.status).toBe('dead');
  });
});
