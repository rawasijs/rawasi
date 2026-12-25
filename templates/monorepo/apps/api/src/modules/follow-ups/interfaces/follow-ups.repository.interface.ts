import type { Db } from '../../../database/prisma.service';
import type { FollowUpChanges, StoryLine } from '../decide';
import type {
  FollowUpAssigneeOptionDto,
  FollowUpCountsDto,
  FollowUpEntryDto,
  FollowUpStatus,
} from '../dto/follow-up.dto';
import type { FollowUpStateRow } from '../state';
import type { FollowUpSubject } from '../subjects';

export const FOLLOW_UPS_REPOSITORY = Symbol('FOLLOW_UPS_REPOSITORY');

export interface FollowUpRow extends FollowUpStateRow {
  id: string;
  entityType: string;
  entityId: string;
  createdAt: Date;
}

/** Which follow-ups are asked about, on a day. */
export interface FollowUpScope {
  /** The resources whose records the person may open. */
  kinds: readonly string[];
  /** Whose: a person's id, or null for nobody's; left out, everyone's. */
  assigneeId?: string | null;
  /** The day it is, in Riyadh. */
  today: string;
}

/** Who says something of a record (null: the app itself), and when. */
export interface Said {
  authorId: string | null;
  at: Date;
}

/** Someone on the staff who may be given a record. */
export interface FollowUpAssignee {
  id: string;
  name: string;
  email: string;
  locale: string;
}

export interface IFollowUpsRepository {
  /** A page of them, each with who it is about (null: its record is gone). */
  findPage(
    q: FollowUpScope & { status: FollowUpStatus; search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: (FollowUpRow & { subject: FollowUpSubject | null })[]; total: number }>;
  counts(q: FollowUpScope, db?: Db): Promise<FollowUpCountsDto>;
  /** Null for a record nobody has done anything about, which may be there all the same. */
  find(entityType: string, entityId: string, db?: Db): Promise<FollowUpRow | null>;
  findById(id: string, db?: Db): Promise<FollowUpRow | null>;
  /** Who a record is about; null when there is no such record. */
  subject(entityType: string, entityId: string, db?: Db): Promise<FollowUpSubject | null>;
  /** The record's follow-up, made (nobody's, with no day) when it has none. */
  open(entityType: string, entityId: string, db?: Db): Promise<FollowUpRow>;
  update(id: string, changes: FollowUpChanges, db?: Db): Promise<FollowUpRow>;
  remove(entityType: string, entityId: string, db?: Db): Promise<void>;
  /** The record's story, the newest first. */
  entries(
    q: { entityType: string; entityId: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: FollowUpEntryDto[]; total: number }>;
  /** Writes lines of the story, read back in the order they are given. */
  write(id: string, said: Said, story: readonly StoryLine[], db?: Db): Promise<void>;
  addNote(id: string, said: Said, body: string, db?: Db): Promise<FollowUpEntryDto>;
  /** A note of this record; null for anything else. */
  note(
    entityType: string,
    entityId: string,
    noteId: string,
    db?: Db,
  ): Promise<{ id: string; authorId: string | null; body: string } | null>;
  removeNote(noteId: string, db?: Db): Promise<void>;
  /** People on the staff who follow up, and may open this resource's records when one is named. */
  assignees(
    q: { entityType?: string; search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: FollowUpAssigneeOptionDto[]; total: number }>;
  /** Null for someone who may not be given one. */
  assignee(id: string, entityType?: string, db?: Db): Promise<FollowUpAssignee | null>;
  /** Who has something to go back to by a day: how many, and how many of them are late. */
  dueBy(today: string, db?: Db): Promise<{ person: FollowUpAssignee; due: number; late: number }[]>;
}
