import { randomBytes, randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { SecretBox, UrlNotAllowedError } from '@rawasi/server';
import { paginated, type Locale } from '@rawasi/shared';
import { deliveryBody, pingDelivery, signPayload, webhookHeaderNames } from '@rawasi/webhooks';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { labelOf } from '../../common/permissions';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import type {
  CreateWebhookDto,
  UpdateWebhookDto,
  WebhookDeliveriesQueryDto,
  WebhookDeliveryDto,
  WebhookDto,
  WebhookKindDto,
  WebhookTestDto,
} from './dto/webhook.dto';
import {
  WEBHOOKS_REPOSITORY,
  type DeliveryRow,
  type EndpointRow,
  type IWebhooksRepository,
} from './interfaces/webhooks.repository.interface';
import type { IWebhooksService, WebhookCaller } from './interfaces/webhooks.service.interface';
import { SEND_WEBHOOK } from './jobs/webhooks.jobs';
import { WebhookSender } from './webhook-sender';
import { WebhooksRegistry } from './webhooks.registry';

/** The headers of a delivery: `x-webhook-signature`, `-event` and `-delivery`. */
export const HEADER_PREFIX = 'webhook';
/** What an endpoint's secret is sealed for. */
export const sealedFor = (id: string) => `webhook:${id}`;

const newSecret = () => `whsec_${randomBytes(24).toString('base64url')}`;

@Injectable()
export class WebhooksService implements IWebhooksService {
  constructor(
    @Inject(WEBHOOKS_REPOSITORY) private readonly repo: IWebhooksRepository,
    private readonly registry: WebhooksRegistry,
    private readonly sender: WebhookSender,
    private readonly box: SecretBox,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  kinds(me: WebhookCaller, locale: Locale): WebhookKindDto[] {
    return [...this.registry.kinds()]
      .filter(([resource]) => me.can(`${resource}:view`))
      .map(([resource, actions]) => ({
        ...{ resource, label: labelOf(resource)[locale] },
        events: Object.entries(actions).map(([action, label]) => ({
          ...{ name: `${resource}.${action}`, label: label[locale] },
        })),
      }));
  }

  async list(scopeId: string, q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.repo.page(scopeId, {
      ...{ search: q.search, skip: (q.page - 1) * q.limit, take: q.limit },
    });
    return paginated(rows.map(shown), total, q.page, q.limit);
  }

  async get(scopeId: string, id: string) {
    return shown(await this.found(scopeId, id));
  }

  async create(me: WebhookCaller, dto: CreateWebhookDto) {
    this.checkEvents(me, dto.events);
    await this.checkUrl(dto.url);
    const [id, secret] = [randomUUID(), newSecret()];
    const made = await this.repo.create({
      ...{ id, scopeId: me.scopeId, name: dto.name, url: dto.url, events: dto.events },
      ...{ secret: this.box.seal(secret, sealedFor(id)), isActive: true },
      createdById: me.userId,
    });
    // rawasi:feature audit
    await this.record(made, 'created', { after: { ...shown(made) } });
    // rawasi:end audit
    return { ...shown(made), secret };
  }

  async update(me: WebhookCaller, id: string, dto: UpdateWebhookDto) {
    const before = await this.found(me.scopeId, id);
    const moved = dto.url !== undefined && dto.url !== before.url;
    const told = dto.events ?? before.events;
    // What it is told of already stays, whoever changes the rest; but only someone who may see all
    // of it sends it elsewhere (what was sent before can be sent again to the new address).
    this.checkEvents(me, moved ? told : told.filter((e) => !before.events.includes(e)));
    if (moved) await this.checkUrl(dto.url!);
    const { name, url, events, isActive } = dto;
    const after = await this.repo.update(id, {
      ...(name === undefined ? {} : { name }),
      ...(url === undefined ? {} : { url }),
      ...(events === undefined ? {} : { events }),
      ...(isActive === undefined ? {} : { isActive }),
    });
    // rawasi:feature audit
    await this.record(after, 'updated', {
      ...{ before: { ...shown(before) }, after: { ...shown(after) } },
    });
    // rawasi:end audit
    return shown(after);
  }

  async newSecret(scopeId: string, id: string) {
    await this.found(scopeId, id);
    const secret = newSecret();
    const row = await this.repo.update(id, { secret: this.box.seal(secret, sealedFor(id)) });
    // rawasi:feature audit
    await this.record(row, 'updated', { before: {}, after: { newSecret: true } });
    // rawasi:end audit
    return { ...shown(row), secret };
  }

  async remove(scopeId: string, id: string) {
    const row = await this.found(scopeId, id);
    await this.repo.remove(row.id);
    // rawasi:feature audit
    await this.record(row, 'deleted', { before: { ...shown(row) } });
    // rawasi:end audit
  }

  async test(scopeId: string, id: string): Promise<WebhookTestDto> {
    const row = await this.found(scopeId, id);
    const secret = this.box.open(row.secret, sealedFor(id));
    const ping = pingDelivery({ id, url: row.url, secret }, this.now());
    const body = deliveryBody(ping);
    const names = webhookHeaderNames(HEADER_PREFIX);
    const at = Math.floor(this.now().getTime() / 1000);
    const { ok, status, error } = await this.sender.send({
      ...{ url: row.url, body },
      headers: {
        ...{ [names.event]: ping.event, [names.delivery]: ping.id },
        [names.signature]: signPayload(secret, body, at),
      },
    });
    return { ok, statusCode: status, problem: error ?? null };
  }

  async deliveries(scopeId: string, id: string, q: ListQuery<WebhookDeliveriesQueryDto>) {
    await this.found(scopeId, id);
    const { rows, total } = await this.repo.deliveries({
      ...{ endpointId: id, status: q.status, skip: (q.page - 1) * q.limit, take: q.limit },
    });
    return paginated(rows.map(sentAs), total, q.page, q.limit);
  }

  async again(scopeId: string, id: string, deliveryId: string) {
    await this.found(scopeId, id);
    const delivery = await this.repo.delivery(deliveryId);
    if (delivery?.endpointId !== id) throw missing();
    if (await this.repo.again(id, deliveryId, this.now()))
      await this.jobs.enqueue(SEND_WEBHOOK, { deliveryId });
  }

  private async found(scopeId: string, id: string): Promise<EndpointRow> {
    const row = await this.repo.find(scopeId, id);
    if (!row) throw missing();
    return row;
  }

  /** Those there are, and that whoever asks may see the records of. */
  private checkEvents(me: WebhookCaller, events: readonly string[]): void {
    const known = new Set(this.kinds(me, 'en').flatMap((k) => k.events.map((e) => e.name)));
    const unknown = events.filter((e) => !known.has(e));
    if (unknown.length)
      throw invalid('events', 'No such event, or not one you may see', { unknown });
  }

  /** Refused where it is typed, not found out later by a job. */
  private async checkUrl(url: string): Promise<void> {
    try {
      await this.sender.check(url);
    } catch (e) {
      if (!(e instanceof UrlNotAllowedError)) throw e;
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.WEBHOOK_URL_REFUSED, e.message, {
        ...{ field: 'url', meta: { reason: e.reason } },
      });
    }
  }
  // rawasi:feature audit

  private record(
    row: EndpointRow,
    action: 'created' | 'updated' | 'deleted',
    change: { before?: Record<string, unknown>; after?: Record<string, unknown> },
  ) {
    return this.audit.record({
      ...{ entityType: 'webhooks', entityId: row.id, action, ...change },
      ...(row.scopeId === 'default' ? {} : { scopeId: row.scopeId }),
    });
  }
  // rawasi:end audit
}

const shown = (r: EndpointRow): WebhookDto => ({
  ...{ id: r.id, name: r.name, url: r.url, events: r.events, isActive: r.isActive },
  ...{ pausedAt: r.pausedAt, createdAt: r.createdAt },
});
const sentAs = (d: DeliveryRow): WebhookDeliveryDto => ({
  ...{ id: d.id, event: d.event, status: d.status, attempts: d.attempts },
  ...{ nextAttemptAt: d.nextAttemptAt, statusCode: d.statusCode, problem: d.problem },
  ...{ durationMs: d.durationMs, createdAt: d.createdAt },
});
const missing = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such webhook');
const invalid = (field: string, message: string, meta: Record<string, unknown>) =>
  AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, message, { field, meta });
