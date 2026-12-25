import type { Principal } from '@rawasi/nest-auth';
import { vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service';
import type { FollowUpChanges, StoryLine } from '../decide';
import type {
  FollowUpRow,
  IFollowUpsRepository,
  Said,
} from '../interfaces/follow-ups.repository.interface';
import { dayAt } from '../state';

export const NOW = new Date('2026-12-16T09:00:00Z');
export const RECORD = { entityType: 'bookings', entityId: 'b1' };
export const PERSON = { id: 'u2', name: 'نورة', email: 'noura@example.com', locale: 'ar' };

export const person = (over: Partial<Principal> = {}): Principal => ({
  ...{ type: 'user', id: 'u1', userId: 'u1' },
  permissions: ['follow-ups:view', 'follow-ups:update', 'bookings:view'],
  ...over,
});

export const row = (over: Partial<FollowUpRow> = {}): FollowUpRow => ({
  id: 'f1',
  ...RECORD,
  assignee: null,
  dueOn: null,
  doneAt: null,
  createdAt: new Date('2026-12-10T09:00:00Z'),
  ...over,
});

export type Mocked<T> = { [K in keyof T]: ReturnType<typeof vi.fn> };

/** One follow-up kept as the database would, and what was written of its story. */
export function followUps(first: FollowUpRow | null = null) {
  let kept = first;
  const story: (StoryLine & { authorId: string | null })[] = [];
  const repo: Mocked<IFollowUpsRepository> = {
    findPage: vi.fn(() =>
      Promise.resolve({ rows: kept ? [{ ...kept, subject: null }] : [], total: kept ? 1 : 0 }),
    ),
    counts: vi.fn().mockResolvedValue({ now: 1, late: 0, coming: 0, unplanned: 0 }),
    find: vi.fn(() => Promise.resolve(kept)),
    findById: vi.fn(() => Promise.resolve(kept)),
    subject: vi.fn().mockResolvedValue({
      ...{ name: 'خالد', about: 'يسأل عن موعد', phone: '+966551234567', email: null },
    }),
    open: vi.fn(() => Promise.resolve((kept ??= row()))),
    update: vi.fn((_id: string, { assigneeId, dueOn, ...rest }: FollowUpChanges) => {
      kept = {
        ...kept!,
        ...rest,
        ...(dueOn === undefined ? {} : { dueOn: dueOn && dayAt(dueOn) }),
        ...(assigneeId === undefined
          ? {}
          : { assignee: assigneeId && { ...PERSON, id: assigneeId, isActive: true } }),
      } as FollowUpRow;
      return Promise.resolve(kept);
    }),
    remove: vi.fn().mockResolvedValue(undefined),
    entries: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    write: vi.fn((_id: string, { authorId }: Said, lines: readonly StoryLine[]) => {
      story.push(...lines.map((line) => ({ ...line, authorId })));
      return Promise.resolve();
    }),
    addNote: vi.fn((_id: string, _said: Said, body: string) =>
      Promise.resolve({ id: 'n1', kind: 'note', body }),
    ),
    note: vi.fn().mockResolvedValue({ id: 'n1', authorId: 'u1', body: 'اتصلت به' }),
    removeNote: vi.fn().mockResolvedValue(undefined),
    assignees: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    assignee: vi.fn().mockResolvedValue(PERSON),
    dueBy: vi.fn().mockResolvedValue([]),
  };
  return { repo, story, port: repo as unknown as IFollowUpsRepository };
}

/** Transactions that only run what they are given. */
export const prisma = {
  $transaction: (run: (tx: object) => Promise<unknown>) => run({}),
} as unknown as PrismaService;
