import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { DEFAULT_SCOPE } from '../../common/access';
import { CLOCK, type Clock } from '../../common/clock';
import type { IWebhooks, WebhookActions, WebhookHappened } from './interfaces/webhooks.interface';
import {
  WEBHOOKS_REPOSITORY,
  type IWebhooksRepository,
} from './interfaces/webhooks.repository.interface';
import { SEND_WEBHOOK } from './jobs/webhooks.jobs';

const RECORD: WebhookActions = {
  created: { ar: 'أُضيف', en: 'Added' },
  updated: { ar: 'عُدّل', en: 'Changed' },
  deleted: { ar: 'حُذف', en: 'Deleted' },
};

/** What the app's modules say happens to their records, and the telling of it. */
@Injectable()
export class WebhooksRegistry implements IWebhooks {
  private readonly logger = new Logger(WebhooksRegistry.name);
  private readonly known = new Map<string, WebhookActions>();

  constructor(
    @Inject(WEBHOOKS_REPOSITORY) private readonly repo: IWebhooksRepository,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  kind(resource: string, actions: WebhookActions = RECORD): void {
    this.known.set(resource, actions);
  }
  kinds(): ReadonlyMap<string, WebhookActions> {
    return this.known;
  }

  async happened(resource: string, action: string, what: WebhookHappened): Promise<void> {
    const event = `${resource}.${action}`;
    try {
      const told = (await this.repo.ofScope(what.scopeId ?? DEFAULT_SCOPE)).filter(
        (e) => e.isActive && e.events.includes(event),
      );
      if (told.length === 0) return;
      const rows = told.map((e) => ({
        ...{ id: randomUUID(), endpointId: e.id, event, data: what.data },
        onceKey: what.once ? `${event}:${what.once}` : randomUUID(),
        nextAttemptAt: this.now(),
      }));
      await this.repo.addDeliveries(rows);
      // One that was said before was not added: its job finds nothing, and does nothing.
      for (const { id } of rows) await this.jobs.enqueue(SEND_WEBHOOK, { deliveryId: id });
    } catch (e) {
      this.logger.error(
        `${event} of ${what.data.id} was not told to other systems`,
        e instanceof Error ? e.stack : String(e),
      );
    }
  }
}
