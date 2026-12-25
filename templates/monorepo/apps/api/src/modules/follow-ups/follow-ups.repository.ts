import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { byName, upserting } from '../../database/engine';
import { nameSearch } from '../../database/name-search';
import { PrismaService, type Db } from '../../database/prisma.service';
import { PERMISSIONS } from '../../common/permissions';
import type { FollowUpChanges, StoryLine } from './decide';
import type { FollowUpEntryDto, FollowUpEntryKind, FollowUpStatus } from './dto/follow-up.dto';
import type {
  FollowUpRow,
  FollowUpScope,
  IFollowUpsRepository,
  Said,
} from './interfaces/follow-ups.repository.interface';
import { dayAt, dayIn, FOLLOW_UP_STATE } from './state';
import { SUBJECTS, type FollowUpSubject } from './subjects';

/** The most records of each kind a search looks among: the newest it finds. */
const MOST_FOUND = 500;

const select = {
  ...{ id: true, entityType: true, entityId: true, createdAt: true },
  ...FOLLOW_UP_STATE,
} as const;

const person = { select: { id: true, name: true } } as const;
const entry = {
  ...{ id: true, kind: true, body: true, day: true, createdAt: true },
  ...{ person, author: person },
} as const;

const toEntry = ({
  kind,
  day,
  ...row
}: Prisma.FollowUpEntryGetPayload<{ select: typeof entry }>): FollowUpEntryDto => ({
  ...row,
  kind: kind as FollowUpEntryKind,
  day: day && dayIn(day),
});

const waits = { doneAt: null };
/** Which ones each status is, on a day. */
const WHERE: Record<FollowUpStatus | 'late', (today: Date) => Prisma.FollowUpWhereInput> = {
  now: (today) => ({ ...waits, dueOn: { lte: today } }),
  late: (today) => ({ ...waits, dueOn: { lt: today } }),
  coming: (today) => ({ ...waits, dueOn: { gt: today } }),
  unplanned: () => ({ ...waits, dueOn: null }),
  done: () => ({ doneAt: { not: null } }),
  any: () => ({}),
};
/** By its day, then whoever has waited longest first; what is finished with, the last one first. */
const waiting: Prisma.FollowUpOrderByWithRelationInput[] = [
  { dueOn: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' },
];
const orderOf = (status: FollowUpStatus): Prisma.FollowUpOrderByWithRelationInput[] =>
  status === 'done'
    ? [{ doneAt: 'desc' }, { id: 'desc' }]
    : status === 'any'
      ? [{ createdAt: 'desc' }, { id: 'desc' }]
      : waiting;

/** Given to nobody, or to someone whose account was stopped since. */
const NOBODYS = { OR: [{ assigneeId: null }, { assignee: { isActive: false } }] };

const inScope = ({ kinds, assigneeId }: FollowUpScope): Prisma.FollowUpWhereInput => ({
  entityType: { in: [...kinds] },
  ...(assigneeId === undefined ? {} : assigneeId === null ? NOBODYS : { assigneeId }),
});

/** Someone on the staff who follows up, and may open this resource's records when one is named. */
const mayFollow = (entityType?: string) => {
  const { view, update } = PERMISSIONS.followUps;
  const keys = [view, update, ...(entityType ? [`${entityType}:view`] : [])];
  return {
    isActive: true,
    OR: [{ isAdmin: true }, { role: { permissions: { array_contains: keys } } }],
  } satisfies Prisma.UserWhereInput;
};
const worker = { id: true, name: true, email: true, locale: true } as const;

@Injectable()
export class FollowUpsRepository implements IFollowUpsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    q: FollowUpScope & { status: FollowUpStatus; search?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where: Prisma.FollowUpWhereInput = {
      AND: [
        inScope(q),
        WHERE[q.status](dayAt(q.today)),
        ...(q.search ? [{ OR: await this.found(q.kinds, q.search, db) }] : []),
      ],
    };
    const [rows, total] = await Promise.all([
      db.followUp.findMany({
        where,
        select,
        orderBy: orderOf(q.status),
        skip: q.skip,
        take: q.take,
      }),
      db.followUp.count({ where }),
    ]);
    const subjects = await this.subjectsOf(rows, db);
    return {
      rows: rows.map((row) => ({ ...row, subject: subjects.get(row.entityId) ?? null })),
      total,
    };
  }

  async counts(q: FollowUpScope, db: Db = this.prisma) {
    const count = (status: FollowUpStatus | 'late') =>
      db.followUp.count({ where: { AND: [inScope(q), WHERE[status](dayAt(q.today))] } });
    const [now, late, coming, unplanned] = await Promise.all([
      count('now'),
      count('late'),
      count('coming'),
      count('unplanned'),
    ]);
    return { now, late, coming, unplanned };
  }

  find(entityType: string, entityId: string, db: Db = this.prisma) {
    return db.followUp.findUnique({
      where: { entityType_entityId: { entityType, entityId } },
      select,
    });
  }

  findById(id: string, db: Db = this.prisma) {
    return db.followUp.findUnique({ where: { id }, select });
  }

  async subject(entityType: string, entityId: string, db: Db = this.prisma) {
    const [found] = (await SUBJECTS[entityType]?.read(db, [entityId])) ?? [];
    return found ? toSubject(found) : null;
  }

  open(entityType: string, entityId: string, db: Db = this.prisma): Promise<FollowUpRow> {
    return upserting(() =>
      db.followUp.upsert({
        where: { entityType_entityId: { entityType, entityId } },
        create: {
          entityType,
          entityId,
          // rawasi:feature cms
          // A message is deleted with what was planned for it.
          messageId: entityType === 'cms-messages' ? entityId : null,
          // rawasi:end cms
        },
        update: {},
        select,
      }),
    );
  }

  update(id: string, { dueOn, ...rest }: FollowUpChanges, db: Db = this.prisma) {
    return db.followUp.update({
      where: { id },
      data: { ...rest, ...(dueOn === undefined ? {} : { dueOn: dueOn && dayAt(dueOn) }) },
      select,
    });
  }

  async remove(entityType: string, entityId: string, db: Db = this.prisma) {
    await db.followUp.deleteMany({ where: { entityType, entityId } });
  }

  async entries(
    q: { entityType: string; entityId: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where = { followUp: { entityType: q.entityType, entityId: q.entityId } };
    const [rows, total] = await Promise.all([
      db.followUpEntry.findMany({
        where,
        select: entry,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.followUpEntry.count({ where }),
    ]);
    return { rows: rows.map(toEntry), total };
  }

  async write(
    id: string,
    { authorId, at }: Said,
    story: readonly StoryLine[],
    db: Db = this.prisma,
  ) {
    await db.followUpEntry.createMany({
      data: story.map(({ day, ...line }, i) => ({
        ...line,
        ...{ followUpId: id, authorId, day: day ? dayAt(day) : null },
        // Said at once, read one after the other: a thousandth of a second apart.
        createdAt: new Date(at.getTime() + i),
      })),
    });
  }

  async addNote(id: string, { authorId, at }: Said, body: string, db: Db = this.prisma) {
    return toEntry(
      await db.followUpEntry.create({
        data: { followUpId: id, kind: 'note', body, authorId, createdAt: at },
        select: entry,
      }),
    );
  }

  async note(entityType: string, entityId: string, noteId: string, db: Db = this.prisma) {
    const found = await db.followUpEntry.findFirst({
      where: { id: noteId, kind: 'note', followUp: { entityType, entityId } },
      select: { id: true, authorId: true, body: true },
    });
    return found && { ...found, body: found.body ?? '' };
  }

  async removeNote(noteId: string, db: Db = this.prisma) {
    await db.followUpEntry.delete({ where: { id: noteId } });
  }

  async assignees(
    q: { entityType?: string; search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const where: Prisma.UserWhereInput = {
      AND: [mayFollow(q.entityType), q.search ? { OR: nameSearch(q.search) } : {}],
    };
    const [rows, total, pinned] = await Promise.all([
      db.user.findMany({
        where,
        ...person,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.user.count({ where }),
      // Someone who left since is still named on what was theirs.
      q.skip === 0 && q.ids.length > 0
        ? db.user.findMany({ where: { id: { in: q.ids } }, ...person })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((u) => u.id));
    return {
      rows: [...pinned, ...rows.filter((u) => !pinnedIds.has(u.id))].map((u) => ({
        id: u.id,
        label: u.name,
      })),
      total,
    };
  }

  assignee(id: string, entityType?: string, db: Db = this.prisma) {
    return db.user.findFirst({ where: { id, ...mayFollow(entityType) }, select: worker });
  }

  async dueBy(today: string, db: Db = this.prisma) {
    const sums = new Map<string, { due: number; late: number }>();
    for (const entityType of Object.keys(SUBJECTS)) {
      const days = await db.followUp.groupBy({
        by: ['assigneeId', 'dueOn'],
        where: { ...WHERE.now(dayAt(today)), entityType, assignee: mayFollow(entityType) },
        _count: { _all: true },
      });
      for (const { assigneeId, dueOn, _count } of days) {
        const sum = sums.get(assigneeId!) ?? { due: 0, late: 0 };
        sum.due += _count._all;
        if (dueOn! < dayAt(today)) sum.late += _count._all;
        sums.set(assigneeId!, sum);
      }
    }
    const people = await db.user.findMany({
      where: { id: { in: [...sums.keys()] } },
      select: worker,
    });
    return people.map((person) => ({ person, ...sums.get(person.id)! }));
  }

  /** The records of these kinds a search finds. */
  private found(
    kinds: readonly string[],
    search: string,
    db: Db,
  ): Promise<Prisma.FollowUpWhereInput[]> {
    return Promise.all(
      kinds.map(async (entityType) => {
        const records = (await SUBJECTS[entityType]?.find(db, search, MOST_FOUND)) ?? [];
        return { entityType, entityId: { in: records.map((r) => r.id) } };
      }),
    );
  }

  /** Who each of these is about, by the record's id: a query a kind, whatever their number. */
  private async subjectsOf(
    rows: readonly { entityType: string; entityId: string }[],
    db: Db,
  ): Promise<Map<string, FollowUpSubject>> {
    const ids = new Map<string, string[]>();
    for (const { entityType, entityId } of rows)
      ids.set(entityType, [...(ids.get(entityType) ?? []), entityId]);
    const read = await Promise.all(
      [...ids].map(
        async ([entityType, those]) => (await SUBJECTS[entityType]?.read(db, those)) ?? [],
      ),
    );
    return new Map(read.flat().map((subject) => [subject.id, toSubject(subject)]));
  }
}

const toSubject = ({ name, about, phone, email }: FollowUpSubject): FollowUpSubject => ({
  name,
  about,
  phone,
  email,
});
