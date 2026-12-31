import { Global, Module } from '@nestjs/common';
import { TRASH, TRASH_REPOSITORY, TRASH_SERVICE } from './interfaces/trash.interface';
import { EmptyTrashHandler } from './jobs/empty-trash.handler';
import { PlatformTrashController } from './platform-trash.controller';
// rawasi:feature organizations
import { TrashController } from './trash.controller';
// rawasi:end organizations
import { TrashKeeper } from './trash.keeper';
import { TrashRepository } from './trash.repository';
import { TrashService } from './trash.service';

/**
 * What was deleted, kept 30 days as it was. Global: a service deletes with
 * `trash.remove({ type, model, id, title }, (tx) => repo.delete(id, tx))` (`@Inject(TRASH)`), and
 * `pnpm rawasi make:module` writes that into every new module.
 */
@Global()
@Module({
  controllers: [
    PlatformTrashController,
    // rawasi:feature organizations
    TrashController,
    // rawasi:end organizations
  ],
  providers: [
    TrashKeeper,
    EmptyTrashHandler,
    { provide: TRASH, useExisting: TrashKeeper },
    { provide: TRASH_REPOSITORY, useClass: TrashRepository },
    { provide: TRASH_SERVICE, useClass: TrashService },
  ],
  exports: [TRASH],
})
export class TrashModule {}
