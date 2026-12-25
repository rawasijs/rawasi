import type { JobQueue } from '@rawasi/nest-jobs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
// rawasi:feature audit
import type { IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { FollowUpsService } from '../follow-ups.service';
import type { FollowUpRow } from '../interfaces/follow-ups.repository.interface';
import { FOLLOW_UP_ASSIGNED } from '../jobs/follow-up.jobs';
import { dayAt } from '../state';
import { followUps, NOW, person, prisma, RECORD, row } from './fixtures';

// Two kinds of the tests' own, whatever the project follows.
vi.mock('../subjects', () => {
  const kind = (name: string) => ({ page: (id: string) => `/${name}/${id}` });
  return { SUBJECTS: { bookings: kind('bookings'), orders: kind('orders') } };
});

const sara = { id: 'u1', name: 'سارة', isActive: true };

describe('FollowUpsService', () => {
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit

  const serviceWith = (first: FollowUpRow | null = null) => {
    const { repo, story, port } = followUps(first);
    const service = new FollowUpsService(
      port,
      prisma,
      jobs as unknown as JobQueue,
      () => NOW,
      // rawasi:feature audit
      audit as unknown as IAuditTrail,
      // rawasi:end audit
    );
    return { service, repo, story };
  };

  beforeEach(() => {
    jobs = { enqueue: vi.fn() };
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
  });

  it('lists only the kinds a person may open, and whose are asked for', async () => {
    const { service, repo } = serviceWith(row({ assignee: sara, dueOn: dayAt('2026-12-14') }));
    const q = { page: 2, limit: 20, status: 'now' as const };
    const found = await service.list(person(), { ...q, assignee: 'me', search: 'خالد' });
    expect(repo.findPage).toHaveBeenCalledWith({
      ...{ kinds: ['bookings'], assigneeId: 'u1', today: '2026-12-16' },
      ...{ status: 'now', search: 'خالد', skip: 20, take: 20 },
    });
    expect(found.data).toEqual([
      {
        ...RECORD,
        ...{ assignee: sara, dueOn: '2026-12-14', isLate: true, doneAt: null },
        ...{ subject: null, page: '/bookings/b1', openedAt: row().createdAt },
      },
    ]);

    await service.counts(person({ isAdmin: true, permissions: [] }), { assignee: 'all' });
    expect(repo.counts).toHaveBeenLastCalledWith({
      ...{ kinds: ['bookings', 'orders'], today: '2026-12-16' },
    });
    await service.counts(person(), { assignee: 'none' });
    expect(repo.counts).toHaveBeenLastCalledWith(expect.objectContaining({ assigneeId: null }));
    await service.counts(person(), { assignee: 'u7' });
    expect(repo.counts).toHaveBeenLastCalledWith(expect.objectContaining({ assigneeId: 'u7' }));
  });

  it('shows a record nobody has done anything about, writing nothing', async () => {
    const { service, repo } = serviceWith();
    expect(await service.get(person(), RECORD)).toEqual({
      ...RECORD,
      ...{ assignee: null, dueOn: null, isLate: false, doneAt: null, openedAt: null },
      subject: { name: 'خالد', about: 'يسأل عن موعد', phone: '+966551234567', email: null },
      page: '/bookings/b1',
    });
    expect(repo.open).not.toHaveBeenCalled();
  });

  it('answers for no record that is not there, nor for one the person may not open', async () => {
    const { service, repo } = serviceWith();
    const status = (n: number) => expect.objectContaining({ status: n }) as Error;
    await expect(service.get(person(), { ...RECORD, entityType: 'toString' })).rejects.toEqual(
      status(404),
    );
    await expect(service.get(person(), { ...RECORD, entityType: 'orders' })).rejects.toEqual(
      status(403),
    );
    repo.subject.mockResolvedValue(null);
    await expect(service.get(person(), RECORD)).rejects.toEqual(status(404));
    await expect(service.addNote(person(), RECORD, 'مرحبا')).rejects.toEqual(status(404));
    expect(repo.open).not.toHaveBeenCalled();
  });

  it('gives a record to someone with its day, tells them and writes the story', async () => {
    const { service, repo, story } = serviceWith();
    const after = await service.update(person(), RECORD, {
      assigneeId: 'u2',
      dueOn: '2026-12-16',
    });
    expect(after).toMatchObject({ assignee: { id: 'u2' }, dueOn: '2026-12-16', isLate: false });
    expect(repo.assignee).toHaveBeenCalledWith('u2', 'bookings');
    expect(story).toEqual([
      { kind: 'assigned', personId: 'u2', authorId: 'u1' },
      { kind: 'planned', day: '2026-12-16', authorId: 'u1' },
    ]);
    expect(jobs.enqueue).toHaveBeenCalledExactlyOnceWith(FOLLOW_UP_ASSIGNED, {
      ...{ followUpId: 'f1', assigneeId: 'u2' },
    });
    // rawasi:feature audit
    expect(audit.record).toHaveBeenCalledExactlyOnceWith(
      {
        ...RECORD,
        action: 'updated',
        before: { assignee: null, dueOn: null, doneAt: null },
        after: { assignee: 'نورة', dueOn: '2026-12-16', doneAt: null },
      },
      expect.anything(),
    );
    // rawasi:end audit

    // The same again: nothing is written or told twice.
    await service.update(person(), RECORD, { assigneeId: 'u2', dueOn: '2026-12-16' });
    expect(story).toHaveLength(2);
    expect(jobs.enqueue).toHaveBeenCalledTimes(1);
  });

  it('tells nobody what they took themselves, or what is finished with', async () => {
    const { service } = serviceWith();
    await service.update(person(), RECORD, { assigneeId: 'u1' });
    await service.update(person(), RECORD, { assigneeId: 'u2', done: true });
    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it('refuses a day gone by, and someone who could not open it', async () => {
    const { service, repo, story } = serviceWith(row({ dueOn: dayAt('2026-12-10') }));
    const refused = (field: string) =>
      expect.objectContaining({ items: [expect.objectContaining({ field })] }) as Error;
    await expect(service.update(person(), RECORD, { dueOn: '2026-12-15' })).rejects.toEqual(
      refused('dueOn'),
    );
    repo.assignee.mockResolvedValue(null);
    await expect(service.update(person(), RECORD, { assigneeId: 'u9' })).rejects.toEqual(
      refused('assigneeId'),
    );
    expect(story).toEqual([]);
    // One that is late already is changed all the same.
    repo.assignee.mockResolvedValue({ id: 'u1' });
    await service.update(person(), RECORD, { assigneeId: 'u1', dueOn: '2026-12-10' });
    expect(story).toEqual([{ kind: 'assigned', personId: 'u1', authorId: 'u1' }]);
  });

  it('is finished with even when its record was deleted since', async () => {
    const { service, repo } = serviceWith(row());
    repo.subject.mockResolvedValue(null);
    const after = await service.update(person(), RECORD, { done: true });
    expect(after).toMatchObject({ doneAt: NOW, subject: null });
  });

  it('keeps notes, and lets a note go only by who wrote it or an administrator', async () => {
    const { service, repo } = serviceWith();
    expect(await service.addNote(person(), RECORD, 'اتصلت به')).toMatchObject({ kind: 'note' });
    expect(repo.addNote).toHaveBeenCalledWith('f1', { authorId: 'u1', at: NOW }, 'اتصلت به');

    await service.removeNote(person(), RECORD, 'n1');
    expect(repo.note).toHaveBeenLastCalledWith('bookings', 'b1', 'n1');
    // rawasi:feature audit
    expect(audit.record).toHaveBeenLastCalledWith(
      expect.objectContaining({ before: { note: 'اتصلت به' }, after: { note: null } }),
    );
    // rawasi:end audit
    const another = person({ userId: 'u5' });
    await expect(service.removeNote(another, RECORD, 'n1')).rejects.toMatchObject({ status: 403 });
    await service.removeNote({ ...another, isAdmin: true }, RECORD, 'n1');
    expect(repo.removeNote).toHaveBeenCalledTimes(2);
    repo.note.mockResolvedValue(null);
    await expect(service.removeNote(person(), RECORD, 'n1')).rejects.toMatchObject({ status: 404 });
  });

  it('reads the story and the people to choose from a page at a time', async () => {
    const { service, repo } = serviceWith(row());
    await service.entries(person(), RECORD, { page: 3, limit: 10 });
    expect(repo.entries).toHaveBeenCalledWith({ ...RECORD, skip: 20, take: 10 });
    await service.assignees({ page: 1, limit: 15, entityType: 'bookings', includeIds: ['u2'] });
    expect(repo.assignees).toHaveBeenCalledWith({
      ...{ entityType: 'bookings', search: undefined, skip: 0, take: 15, ids: ['u2'] },
    });
  });
});
