import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { businessToday, paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { PrismaService } from '../../database/prisma.service';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { decide } from './decide';
import type {
  FollowUpAssigneeQueryDto,
  FollowUpDto,
  FollowUpEntryDto,
  FollowUpQueryDto,
  FollowUpScopeDto,
  UpdateFollowUpDto,
} from './dto/follow-up.dto';
import {
  FOLLOW_UPS_REPOSITORY,
  type FollowUpRow,
  type FollowUpScope,
  type IFollowUpsRepository,
} from './interfaces/follow-ups.repository.interface';
import type { FollowedRecord, IFollowUpsService } from './interfaces/follow-ups.service.interface';
import { FOLLOW_UP_ASSIGNED } from './jobs/follow-up.jobs';
import { followUpState } from './state';
import { SUBJECTS, type FollowUpSubject } from './subjects';

const may = (me: Principal, key: string) =>
  me.isAdmin === true || (me.permissions ?? []).includes(key);
const missing = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Record not found');

/**
 * Who goes back to each record, when, and what was said: for whatever kinds `subjects.ts` reads.
 * Following up is its own permission, and a record is followed only by who may open it.
 */
@Injectable()
export class FollowUpsService implements IFollowUpsService {
  constructor(
    @Inject(FOLLOW_UPS_REPOSITORY) private readonly repo: IFollowUpsRepository,
    private readonly prisma: PrismaService,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(me: Principal, q: ListQuery<FollowUpQueryDto>) {
    const { rows, total } = await this.repo.findPage({
      ...this.scope(me, q.assignee),
      status: q.status,
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map(({ subject, ...row }) => this.shown(row, subject, row)),
      total,
      q.page,
      q.limit,
    );
  }

  counts(me: Principal, q: FollowUpScopeDto) {
    return this.repo.counts(this.scope(me, q.assignee));
  }

  async assignees(q: ListQuery<FollowUpAssigneeQueryDto>) {
    const { rows, total } = await this.repo.assignees({
      entityType: q.entityType,
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(me: Principal, record: FollowedRecord): Promise<FollowUpDto> {
    const { subject, row } = await this.record(me, record);
    return this.shown(record, subject, row);
  }

  async update(
    me: Principal,
    record: FollowedRecord,
    dto: UpdateFollowUpDto,
  ): Promise<FollowUpDto> {
    const { subject } = await this.record(me, record);
    if (dto.assigneeId && !(await this.repo.assignee(dto.assigneeId, record.entityType)))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.NOT_FOUND,
        'Nobody with this id may open it and follow it up',
        { field: 'assigneeId' },
      );
    const now = this.now();
    const { id } = await this.repo.open(record.entityType, record.entityId);
    const { row, changes } = await this.prisma.$transaction(async (tx) => {
      const before = await this.repo.findById(id, tx);
      if (!before) throw missing();
      const { changes, story } = decide(followUpState(before, now), dto, now);
      if (changes.dueOn && changes.dueOn < businessToday(now))
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.VALIDATION_ERROR,
          'That day has gone by',
          { field: 'dueOn', meta: { rule: 'notBefore' } },
        );
      if (story.length === 0) return { row: before, changes };
      const row = await this.repo.update(id, changes, tx);
      await this.repo.write(id, { authorId: me.userId, at: now }, story, tx);
      // rawasi:feature audit
      const told = (r: FollowUpRow) => {
        const { assignee, dueOn, doneAt } = followUpState(r, now);
        return { assignee: assignee?.name ?? null, dueOn, doneAt };
      };
      await this.audit.record(
        { ...record, action: 'updated', before: told(before), after: told(row) },
        tx,
      );
      // rawasi:end audit
      return { row, changes };
    });
    // Whoever took it themselves knows.
    if (changes.assigneeId && changes.assigneeId !== me.userId && !row.doneAt)
      await this.jobs.enqueue(FOLLOW_UP_ASSIGNED, {
        followUpId: id,
        assigneeId: changes.assigneeId,
      });
    return this.shown(record, subject, row);
  }

  async entries(me: Principal, record: FollowedRecord, q: ListQuery<PaginationQueryDto>) {
    await this.record(me, record);
    const { rows, total } = await this.repo.entries({
      entityType: record.entityType,
      entityId: record.entityId,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async addNote(me: Principal, record: FollowedRecord, body: string): Promise<FollowUpEntryDto> {
    await this.record(me, record);
    const { id } = await this.repo.open(record.entityType, record.entityId);
    return this.repo.addNote(id, { authorId: me.userId, at: this.now() }, body);
  }

  async removeNote(me: Principal, record: FollowedRecord, noteId: string): Promise<void> {
    await this.record(me, record);
    const note = await this.repo.note(record.entityType, record.entityId, noteId);
    if (!note) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Note not found');
    if (note.authorId !== me.userId && me.isAdmin !== true)
      throw AppError.forbidden(ERROR_CODES.FORBIDDEN, 'Someone else wrote it');
    await this.repo.removeNote(noteId);
    // rawasi:feature audit
    await this.audit.record({
      ...record,
      action: 'updated',
      before: { note: note.body },
      after: { note: null },
    });
    // rawasi:end audit
  }

  /** The kinds a person may open, and whose are asked for. */
  private scope(me: Principal, assignee: string): FollowUpScope {
    return {
      kinds: Object.keys(SUBJECTS).filter((kind) => may(me, `${kind}:view`)),
      today: businessToday(this.now()),
      ...(assignee === 'all'
        ? {}
        : { assigneeId: assignee === 'me' ? me.userId : assignee === 'none' ? null : assignee }),
    };
  }

  /**
   * A record as whoever may open it finds it: who it is about, and what was decided so far. One
   * deleted without a word to `removed` can still be finished with, or it would wait for ever.
   */
  private async record(
    me: Principal,
    { entityType, entityId }: FollowedRecord,
  ): Promise<{ subject: FollowUpSubject | null; row: FollowUpRow | null }> {
    if (!Object.hasOwn(SUBJECTS, entityType)) throw missing();
    if (!may(me, `${entityType}:view`))
      throw AppError.forbidden(ERROR_CODES.FORBIDDEN, 'You may not open this kind of record');
    const [subject, row] = await Promise.all([
      this.repo.subject(entityType, entityId),
      this.repo.find(entityType, entityId),
    ]);
    if (!subject && !row) throw missing();
    return { subject, row };
  }

  private shown(
    { entityType, entityId }: FollowedRecord,
    subject: FollowUpSubject | null,
    row: FollowUpRow | null,
  ): FollowUpDto {
    return {
      ...followUpState(row ?? { assignee: null, dueOn: null, doneAt: null }, this.now()),
      ...{ entityType, entityId, subject },
      page: SUBJECTS[entityType]!.page(entityId),
      openedAt: row?.createdAt ?? null,
    };
  }
}
