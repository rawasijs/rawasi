import type { Notifier } from '@rawasi/notify';
import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env';
import type { FollowUpRow } from '../interfaces/follow-ups.repository.interface';
import { FollowUpAssignedHandler } from '../jobs/follow-up-assigned.handler';
import { FollowUpsDueHandler } from '../jobs/follow-ups-due.handler';
import { dayAt } from '../state';
import { followUps, NOW, PERSON, row } from './fixtures';

vi.mock('../subjects', () => ({
  SUBJECTS: { bookings: { page: (id: string) => `/bookings/${id}` } },
}));

const env = { APP_NAME: 'التطبيق', APP_URL: 'https://app.acme.sa/' } as Env;
const noura = { id: 'u2', name: 'نورة', isActive: true };
const theirs = row({ assignee: noura, dueOn: dayAt('2026-12-20') });

describe('FollowUpAssignedHandler', () => {
  /** What is sent of a follow-up, `gone` being what is not there any more when it is told. */
  const told = async (first: FollowUpRow | null, gone?: 'subject' | 'assignee') => {
    const { repo, port } = followUps(first);
    if (gone) repo[gone].mockResolvedValue(null);
    const notifier = { notify: vi.fn().mockResolvedValue([]) };
    await new FollowUpAssignedHandler(port, notifier as unknown as Notifier, env).handle({
      ...{ followUpId: 'f1', assigneeId: 'u2' },
    });
    return notifier.notify;
  };

  it('tells someone what they were given, who it is about and its day', async () => {
    expect(await told(theirs)).toHaveBeenCalledExactlyOnceWith({
      templateKey: 'follow-ups.assigned',
      recipient: { userId: 'u2', email: 'noura@example.com', locale: 'ar' },
      vars: {
        ...{ app: 'التطبيق', name: 'خالد', about: 'يسأل عن موعد', due: '20 ديسمبر 2026' },
        ...{ page: '/bookings/b1', link: 'https://app.acme.sa/bookings/b1' },
      },
      subject: { type: 'bookings', id: 'b1' },
    });
  });

  it('says nothing once it changed: another’s, finished with, deleted, or theirs to open no more', async () => {
    expect(await told(null)).not.toHaveBeenCalled();
    expect(await told({ ...theirs, doneAt: NOW })).not.toHaveBeenCalled();
    expect(await told({ ...theirs, assignee: { ...noura, id: 'u3' } })).not.toHaveBeenCalled();
    expect(await told(theirs, 'subject')).not.toHaveBeenCalled();
    expect(await told(theirs, 'assignee')).not.toHaveBeenCalled();
  });
});

describe('FollowUpsDueHandler', () => {
  it('gives each person one notice, with how many wait for them today', async () => {
    const { repo, port } = followUps();
    repo.dueBy.mockResolvedValue([
      { person: PERSON, due: 5, late: 2 },
      { person: { ...PERSON, id: 'u3', email: 'adam@example.com', locale: 'en' }, due: 1, late: 0 },
    ]);
    const notifier = { notify: vi.fn().mockResolvedValue([]) };
    // Riyadh's 17 December already.
    const now = () => new Date('2026-12-16T22:00:00Z');
    await new FollowUpsDueHandler(port, notifier as unknown as Notifier, now, env).handle();
    expect(repo.dueBy).toHaveBeenCalledWith('2026-12-17');
    expect(notifier.notify).toHaveBeenCalledTimes(2);
    expect(notifier.notify).toHaveBeenNthCalledWith(1, {
      templateKey: 'follow-ups.due',
      recipient: { userId: 'u2', email: 'noura@example.com', locale: 'ar' },
      vars: { app: 'التطبيق', due: 5, late: 2, link: 'https://app.acme.sa/follow-ups' },
    });
    expect(notifier.notify.mock.calls[1]![0]).toMatchObject({
      recipient: { userId: 'u3', locale: 'en' },
      vars: { due: 1, late: 0 },
    });
  });
});
