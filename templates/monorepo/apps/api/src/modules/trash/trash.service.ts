import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { ListQuery } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { isResource, labelOf } from '../../common/permissions';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
// rawasi:feature audit
import type { Db } from '../../database/prisma.service';
// rawasi:end audit
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { putBack } from './common/snapshot';
import type { TrashQueryDto } from './dto/trash.dto';
import {
  TRASH_REPOSITORY,
  type ITrashRepository,
  type ITrashService,
  type TrashCaller,
} from './interfaces/trash.interface';
import { TrashKeeper } from './trash.keeper';

const DAY = 86_400_000;
/** How long what is deleted can still come back. */
export const KEEP_DAYS = 30;
/** Gone for good this many at a time. */
const BATCH = 200;

/**
 * What was deleted, for whoever may see that kind of record; whoever may delete it there may bring
 * it back, or delete it for good.
 */
@Injectable()
export class TrashService implements ITrashService {
  private readonly logger = new Logger(TrashService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(TRASH_REPOSITORY) private readonly repo: ITrashRepository,
    private readonly keeper: TrashKeeper,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(caller: TrashCaller, q: ListQuery<TrashQueryDto>) {
    const seen = (await this.seen(caller)).map((t) => t.type);
    const { rows, total } = await this.repo.findPage({
      scopeId: caller.scopeId,
      types: q.type ? seen.filter((t) => t === q.type) : seen,
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map((r) => ({
        ...r,
        typeLabel: labelOf(r.type)[caller.locale],
        expiresAt: new Date(r.deletedAt.getTime() + KEEP_DAYS * DAY),
        editable: caller.can(`${r.type}:delete`),
      })),
      total,
      q.page,
      q.limit,
    );
  }

  async types(caller: TrashCaller) {
    return (await this.seen(caller)).map((t) => ({ ...t, label: labelOf(t.type)[caller.locale] }));
  }

  async restore(caller: TrashCaller, id: string): Promise<void> {
    const item = await this.editable(caller, id);
    try {
      await this.prisma.$transaction(async (tx) => {
        // Two people press it at once: one of them brings it back.
        if (!(await this.repo.take(id, tx))) throw notFound();
        await putBack(tx, item.data);
        // rawasi:feature audit
        await this.record(caller, item, 'restored', tx);
        // rawasi:end audit
      });
    } catch (e) {
      if (isUniqueViolation(e))
        throw AppError.conflict(
          ERROR_CODES.TRASH_TAKEN,
          'Something else has its name or its address now: change that first',
        );
      throw e;
    }
    await this.keeper.hooksOf(item.type).restored?.(item.entityId);
  }

  async purge(caller: TrashCaller, id: string): Promise<void> {
    const item = await this.editable(caller, id);
    if (!(await this.repo.take(id))) throw notFound();
    // rawasi:feature audit
    await this.record(caller, item, 'purged');
    // rawasi:end audit
    await this.deleteFiles(item);
  }

  async empty(before: Date): Promise<number> {
    let gone = 0;
    for (;;) {
      const items = await this.repo.before(before, BATCH);
      for (const item of items)
        if (await this.repo.take(item.id)) {
          gone += 1;
          await this.deleteFiles(item);
        }
      if (items.length < BATCH) return gone;
    }
  }

  /** The kinds there are, of those the caller may see. */
  private async seen(caller: TrashCaller) {
    return (await this.repo.counts(caller.scopeId)).filter(
      // A module taken out of the app since: nothing to bring its records back to.
      (t) => isResource(t.type) && caller.can(`${t.type}:view`),
    );
  }

  private async editable(caller: TrashCaller, id: string) {
    const item = await this.repo.find(caller.scopeId, id);
    if (!item || !isResource(item.type) || !caller.can(`${item.type}:view`)) throw notFound();
    const key = `${item.type}:delete`;
    if (!caller.can(key))
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN,
        'You may not delete or restore these',
        { meta: { required: [key] } },
      );
    return item;
  }

  // rawasi:feature audit
  private record(
    caller: TrashCaller,
    item: { type: string; entityId: string; title: string },
    what: 'restored' | 'purged',
    tx?: Db,
  ) {
    return this.audit.record(
      {
        entityType: item.type,
        entityId: item.entityId,
        action: what === 'restored' ? 'restored' : 'custom',
        description: what === 'restored' ? item.title : `✕ ${item.title}`,
        ...(caller.scopeId ? { scopeId: caller.scopeId } : {}),
      },
      tx,
    );
  }
  // rawasi:end audit

  private async deleteFiles(item: { id: string; type: string; files: readonly string[] }) {
    if (item.files.length === 0) return;
    try {
      await this.keeper.hooksOf(item.type).purge?.(item.files);
    } catch (e) {
      // The record is gone, so nothing leads to them: leftovers to clean, not an error to show.
      this.logger.warn(`${item.type} ${item.id}: files not deleted (${String(e)})`);
    }
  }
}

const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not in the trash');
