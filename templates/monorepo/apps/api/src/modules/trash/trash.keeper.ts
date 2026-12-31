import { Inject, Injectable } from '@nestjs/common';
import { currentActor } from '@rawasi/nest-common';
import { CLOCK, type Clock } from '../../common/clock';
import { PrismaService, type Db } from '../../database/prisma.service';
import { takeSnapshot } from './common/snapshot';
import {
  TRASH_REPOSITORY,
  type ITrash,
  type ITrashRepository,
  type Trashed,
  type TrashHooks,
} from './interfaces/trash.interface';

/** Keeps what is deleted, in the same transaction: either it is gone and kept, or neither. */
@Injectable()
export class TrashKeeper implements ITrash {
  private readonly kinds = new Map<string, TrashHooks>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(TRASH_REPOSITORY) private readonly repo: ITrashRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async remove(record: Trashed, remove: (tx: Db) => Promise<unknown>): Promise<void> {
    const { model, id, also, ...rest } = record;
    await this.prisma.$transaction(async (tx) => {
      const data = await takeSnapshot(tx, model, id, also);
      if (data)
        await this.repo.keep(
          { ...rest, entityId: id, data, deletedAt: this.now(), deletedById: deleter() },
          tx,
        );
      await remove(tx);
    });
  }

  hooks(type: string, hooks: TrashHooks): void {
    this.kinds.set(type, hooks);
  }

  hooksOf(type: string): TrashHooks {
    return this.kinds.get(type) ?? {};
  }
}

/** The person: a program they connected deletes for them. Nobody, where a job does. */
function deleter(): string | null {
  const actor = currentActor();
  if (!actor || actor.type === 'system') return null;
  return actor.onBehalfOf ?? actor.id;
}
