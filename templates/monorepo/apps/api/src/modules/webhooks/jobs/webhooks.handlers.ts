import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, JOB_QUEUE, type JobHandler, type JobQueue } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { SecretBox } from '@rawasi/server';
import { isLocale } from '@rawasi/shared';
import { dispatchDelivery, type WebhookStore } from '@rawasi/webhooks';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import {
  WEBHOOKS_REPOSITORY,
  type EndpointRow,
  type IWebhooksRepository,
} from '../interfaces/webhooks.repository.interface';
import { WebhookSender } from '../webhook-sender';
import { HEADER_PREFIX, sealedFor } from '../webhooks.service';
import { SEND_WEBHOOK, TIDY_WEBHOOKS, type SendWebhookData } from './webhooks.jobs';

const MINUTE = 60_000;
/** Longer than a try may take: no other worker takes the same delivery meanwhile. */
const HELD_MS = 2 * MINUTE;
const LATE_MS = 15 * MINUTE;
const LATE_AT_ONCE = 500;
/** What was told is kept a month. */
const KEPT_MS = 30 * 24 * 60 * MINUTE;

@Injectable()
@HandlesJob(SEND_WEBHOOK)
export class SendWebhookHandler implements JobHandler<SendWebhookData> {
  constructor(
    @Inject(WEBHOOKS_REPOSITORY) private readonly repo: IWebhooksRepository,
    private readonly sender: WebhookSender,
    private readonly box: SecretBox,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    private readonly notifier: Notifier,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ deliveryId }: SendWebhookData): Promise<void> {
    const now = this.now();
    if (!(await this.repo.take(deliveryId, now, new Date(now.getTime() + HELD_MS)))) return;
    const delivery = await this.repo.delivery(deliveryId);
    const endpoint = delivery && (await this.repo.byId(delivery.endpointId));
    if (!endpoint) return;
    if (!endpoint.isActive) return this.repo.giveUp(deliveryId, 'turned_off');

    let [next, paused]: [Date | null, boolean] = [null, false];
    const store: WebhookStore = {
      recordAttempt: async (id, result, then) => {
        next = then.nextAttemptAt;
        await this.repo.recordAttempt(id, result, then);
      },
      recordEndpointResult: (id, ok) => this.repo.recordEndpointResult(id, ok),
      pauseEndpoint: async (id, reason) => {
        paused = true;
        await this.repo.pauseEndpoint(id, reason);
      },
    };
    await dispatchDelivery(
      {
        ...{ id: delivery.id, endpointId: endpoint.id, url: endpoint.url },
        secret: this.box.open(endpoint.secret, sealedFor(endpoint.id)),
        ...{ event: delivery.event, data: delivery.data, scopeId: endpoint.scopeId },
        ...{ createdAt: delivery.createdAt, attempts: delivery.attempts },
      },
      {
        ...{ store, headerPrefix: HEADER_PREFIX, now: this.now },
        send: (input) => this.sender.send(input),
      },
    );
    if (paused) await this.tellPaused(endpoint);
    else if (next)
      await this.jobs.enqueue(
        SEND_WEBHOOK,
        { deliveryId },
        { delayMs: Math.max(0, (next as Date).getTime() - this.now().getTime()) },
      );
  }

  /** Whoever added it is told that it was turned off. */
  private async tellPaused(endpoint: EndpointRow): Promise<void> {
    const person = endpoint.createdById && (await this.repo.person(endpoint.createdById));
    if (!person) return;
    await this.notifier.notify({
      templateKey: TEMPLATES.webhookPaused.key,
      recipient: {
        ...{ userId: person.id, email: person.email },
        locale: isLocale(person.locale) ? person.locale : 'ar',
      },
      vars: {
        ...{ app: this.env.APP_NAME, name: endpoint.name, id: endpoint.id },
        link: `${this.env.APP_URL.replace(/\/+$/, '')}/webhooks/${endpoint.id}`,
      },
      subject: { type: 'webhooks', id: endpoint.id },
    });
  }
}

@Injectable()
@HandlesJob(TIDY_WEBHOOKS)
export class TidyWebhooksHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(TidyWebhooksHandler.name);

  constructor(
    @Inject(WEBHOOKS_REPOSITORY) private readonly repo: IWebhooksRepository,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(): Promise<void> {
    const now = this.now().getTime();
    const late = await this.repo.late(new Date(now - LATE_MS), LATE_AT_ONCE);
    for (const deliveryId of late) await this.jobs.enqueue(SEND_WEBHOOK, { deliveryId });
    const gone = await this.repo.forget(new Date(now - KEPT_MS));
    if (late.length || gone) this.logger.log(`Webhooks tidied: late=${late.length} old=${gone}`);
  }
}
