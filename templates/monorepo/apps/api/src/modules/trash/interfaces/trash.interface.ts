import type { ListQuery } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type { Db } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma';
import type { AlsoKept, Snapshot } from '../common/snapshot';
import type { TrashItemDto, TrashQueryDto, TrashTypeDto } from '../dto/trash.dto';

/** Deletes a record so that it can come back: `@Inject(TRASH)` in the service that deletes it. */
export const TRASH = Symbol('TRASH');

export interface Trashed {
  /** Its resource (`cms-pages`): who may delete it there may bring it back. */
  type: string;
  model: Prisma.ModelName;
  id: string;
  /** What people know it by, in the list of what was deleted. */
  title: string;
  // rawasi:feature organizations
  /** The organization it is in; left out for what belongs to the app's own staff. */
  organizationId?: string;
  // rawasi:end organizations
  /** Rows of another table that go with it, and no relation says so. */
  also?: readonly AlsoKept[];
  /** Its files in the storage: left there until it is gone for good (`onPurge`). */
  files?: readonly string[];
}

/** What a kind of record needs besides its rows. */
export interface TrashHooks {
  /** It is back: tell whoever has to know (the search engines). */
  restored?(id: string): Promise<void>;
  /** It is gone for good: its files are to be deleted now. */
  purge?(files: readonly string[]): Promise<void>;
}

export interface ITrash {
  /** Keeps it, then runs `remove` (the repository's own delete) in the same transaction. */
  remove(record: Trashed, remove: (tx: Db) => Promise<unknown>): Promise<void>;
  /** Called once by the module that owns this kind, as it starts. */
  hooks(type: string, hooks: TrashHooks): void;
}

/** Who asks, and in which organization. */
export interface TrashCaller {
  /** Null for what belongs to the app's own staff. */
  scopeId: string | null;
  locale: Locale;
  can(key: string): boolean;
}

export const TRASH_SERVICE = Symbol('TRASH_SERVICE');
export interface ITrashService {
  list(caller: TrashCaller, q: ListQuery<TrashQueryDto>): Promise<Paginated<TrashItemDto>>;
  types(caller: TrashCaller): Promise<TrashTypeDto[]>;
  restore(caller: TrashCaller, id: string): Promise<void>;
  purge(caller: TrashCaller, id: string): Promise<void>;
  /** What was deleted before `before`, gone for good. */
  empty(before: Date): Promise<number>;
}

export interface TrashRow {
  id: string;
  type: string;
  entityId: string;
  title: string;
  deletedAt: Date;
  deletedBy: { id: string; name: string } | null;
}
export interface FullTrashRow extends TrashRow {
  data: Snapshot;
  files: string[];
}

export const TRASH_REPOSITORY = Symbol('TRASH_REPOSITORY');
export interface ITrashRepository {
  keep(
    record: Omit<Trashed, 'model' | 'also' | 'id'> & {
      entityId: string;
      data: Snapshot;
      deletedAt: Date;
      deletedById: string | null;
    },
    tx: Db,
  ): Promise<void>;
  findPage(q: {
    scopeId: string | null;
    types: readonly string[];
    search?: string;
    skip: number;
    take: number;
  }): Promise<{ rows: TrashRow[]; total: number }>;
  counts(scopeId: string | null): Promise<{ type: string; count: number }[]>;
  find(scopeId: string | null, id: string): Promise<FullTrashRow | null>;
  /** Takes it out: true for the one caller who did. */
  take(id: string, tx?: Db): Promise<boolean>;
  before(at: Date, take: number): Promise<{ id: string; type: string; files: string[] }[]>;
}
