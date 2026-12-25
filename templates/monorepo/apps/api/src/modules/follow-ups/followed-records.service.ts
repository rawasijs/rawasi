import { Inject, Injectable, Logger } from '@nestjs/common';
import { CLOCK, type Clock } from '../../common/clock';
import { PrismaService } from '../../database/prisma.service';
import { decide } from './decide';
import type { IFollowUps } from './interfaces/follow-ups.interface';
import {
  FOLLOW_UPS_REPOSITORY,
  type FollowUpRow,
  type IFollowUpsRepository,
} from './interfaces/follow-ups.repository.interface';
import { followUpState } from './state';

/** What the other modules say of their own records. What goes wrong here never fails them. */
@Injectable()
export class FollowedRecordsService implements IFollowUps {
  private readonly logger = new Logger(FollowedRecordsService.name);

  constructor(
    @Inject(FOLLOW_UPS_REPOSITORY) private readonly repo: IFollowUpsRepository,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  opened(entityType: string, entityId: string): Promise<void> {
    return this.quietly(`hand ${entityType} ${entityId} to the team`, async () =>
      this.turn(await this.repo.open(entityType, entityId), false),
    );
  }

  closed(entityType: string, entityId: string): Promise<void> {
    return this.quietly(`finish with ${entityType} ${entityId}`, async () => {
      const row = await this.repo.find(entityType, entityId);
      if (row) await this.turn(row, true);
    });
  }

  removed(entityType: string, entityId: string): Promise<void> {
    return this.quietly(`forget ${entityType} ${entityId}`, () =>
      this.repo.remove(entityType, entityId),
    );
  }

  /** Finished with, or waiting again, unless it is so already: said by the app, not by a person. */
  private async turn(row: FollowUpRow, done: boolean): Promise<void> {
    const now = this.now();
    const { changes, story } = decide(followUpState(row, now), { done }, now);
    if (story.length === 0) return;
    await this.prisma.$transaction(async (tx) => {
      await this.repo.update(row.id, changes, tx);
      await this.repo.write(row.id, { authorId: null, at: now }, story, tx);
    });
  }

  private async quietly(what: string, run: () => Promise<void>): Promise<void> {
    try {
      await run();
    } catch (e) {
      this.logger.error(`Could not ${what}`, e instanceof Error ? e.stack : undefined);
    }
  }
}
