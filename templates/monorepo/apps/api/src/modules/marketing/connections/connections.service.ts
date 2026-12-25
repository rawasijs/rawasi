import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { shownSource, type TagCodes } from '@rawasi/marketing';
import {
  CONVERSION_PROVIDERS,
  mayTell,
  NEEDS_TEST_CODE,
  PROVIDERS,
  sendConversion,
  type Conversion,
  type ConversionHttp,
  type ConversionProviderName,
  type ConversionSettings,
} from '@rawasi/marketing/server';
import type { ListQuery } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { assertSafeUrl, SecretBox, UrlNotAllowedError } from '@rawasi/server';
import { paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { ENV, type Env } from '../../../config/env';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import {
  CMS_TRACKING_SERVICE,
  type ICmsTrackingService,
} from '../../cms/tracking/interfaces/tracking.service.interface';
import {
  CONVERSIONS_REPOSITORY,
  type ConversionRow,
  type IConversionsRepository,
} from '../conversions/interfaces/conversions.repository.interface';
import type {
  MarketingConnectionDto,
  MarketingConnectionTestDto,
  MarketingDeliveryDto,
  MarketingDeliveryFilterDto,
  MarketingRetriedDto,
  UpdateMarketingConnectionDto,
} from './dto/connection.dto';
import {
  CONNECTIONS_REPOSITORY,
  type ConnectionRow,
  type IConnectionsRepository,
  type ProviderStats,
} from './interfaces/connections.repository.interface';
import {
  CONVERSION_HTTP,
  type IConnectionsService,
} from './interfaces/connections.service.interface';
import { SEND_CONVERSION } from './jobs/conversion.jobs';

/** Older than this, the platforms take nothing. */
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The site's code each platform is told under; the webhook has an address of its own instead. */
const CODES: Readonly<Record<ConversionProviderName, keyof TagCodes | null>> = {
  meta: 'metaPixel',
  tiktok: 'tiktokPixel',
  snapchat: 'snapPixel',
  ga4: 'ga4',
  webhook: null,
};

const none = (provider: ConversionProviderName): ConnectionRow => ({
  provider,
  enabled: false,
  secret: null,
  testCode: null,
  url: null,
});

const sealedFor = (provider: ConversionProviderName) => `marketing:${provider}`;

/**
 * Telling the ad platforms, server to server, of what their visitors did: what a browser that
 * blocks pixels never says, and the payments, which come days after the visit. Each is told of a
 * thing once, by a job, and only of visitors who may be measured; the webhook (the project's own
 * tools) is told of every one.
 */
@Injectable()
export class ConnectionsService implements IConnectionsService {
  constructor(
    @Inject(CONNECTIONS_REPOSITORY) private readonly repo: IConnectionsRepository,
    @Inject(CONVERSIONS_REPOSITORY) private readonly conversions: IConversionsRepository,
    @Inject(CMS_TRACKING_SERVICE) private readonly tracking: ICmsTrackingService,
    @Inject(CONVERSION_HTTP) private readonly http: ConversionHttp,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(SecretBox) private readonly box: SecretBox,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(ENV) private readonly env: Env,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(): Promise<MarketingConnectionDto[]> {
    const [rows, { codes }, stats] = await Promise.all([
      this.repo.all(),
      this.tracking.get(),
      this.repo.stats(this.weekAgo()),
    ]);
    return CONVERSION_PROVIDERS.map((provider) =>
      this.dto(
        rows.find((r) => r.provider === provider) ?? none(provider),
        codes,
        stats.find((s) => s.provider === provider),
      ),
    );
  }

  async update(
    provider: ConversionProviderName,
    dto: UpdateMarketingConnectionDto,
  ): Promise<MarketingConnectionDto> {
    const before = (await this.repo.find(provider)) ?? none(provider);
    const url = provider === 'webhook' ? dto.url : null;
    if (url) await this.checkUrl(url);
    const after: ConnectionRow = {
      provider,
      enabled: dto.enabled ?? before.enabled,
      secret:
        dto.secret === undefined
          ? before.secret
          : dto.secret && this.box.seal(dto.secret, sealedFor(provider)),
      testCode: dto.testCode === undefined ? before.testCode : dto.testCode,
      url: url === undefined ? before.url : url,
    };
    const { codes } = await this.tracking.get();
    if (after.enabled && !this.settings(after, codes)) throw incomplete(provider);
    await this.repo.save(after);
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'marketing',
      entityId: provider,
      action: 'updated',
      before: shown(before),
      after: { ...shown(after), ...(dto.secret ? { newSecret: true } : {}) },
    });
    // rawasi:end audit
    return (await this.list()).find((c) => c.provider === provider)!;
  }

  async test(provider: ConversionProviderName): Promise<MarketingConnectionTestDto> {
    const row = (await this.repo.find(provider)) ?? none(provider);
    const settings = this.settings(row, (await this.tracking.get()).codes, true);
    if (!settings) throw incomplete(provider);
    if (NEEDS_TEST_CODE.includes(provider) && !settings.testCode)
      throw AppError.conflict(
        ERROR_CODES.MARKETING_TEST_CODE_NEEDED,
        'Without the platform’s test code the try would be counted as a real one',
        'testCode',
      );
    const result = await sendConversion(provider, this.madeUp(provider), settings, {
      http: this.http,
    });
    return { ok: result.sent, problem: result.sent ? null : result.problem };
  }

  async retry(provider: ConversionProviderName): Promise<MarketingRetriedDto> {
    const ids = await this.repo.waitAgain(provider, this.weekAgo());
    for (const id of ids) await this.queue(id);
    return { count: ids.length };
  }

  async deliveries(q: ListQuery<MarketingDeliveryFilterDto>) {
    const { rows, total } = await this.repo.deliveries({
      provider: q.provider,
      status: q.status,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<MarketingDeliveryDto>(rows, total, q.page, q.limit);
  }

  async spread(conversionId: string): Promise<void> {
    const connected = (await this.repo.all()).filter((c) => c.enabled);
    if (connected.length === 0) return;
    const conversion = await this.conversions.findById(conversionId);
    if (!conversion) return;
    for (const { provider } of connected) {
      if (!mayTell(provider, about(conversion))) continue;
      const delivery = await this.repo.deliveryOf(provider, conversionId);
      if (delivery.status === 'pending') await this.queue(delivery.id);
    }
  }

  async send(deliveryId: string, lastTry: boolean): Promise<void> {
    const delivery = await this.repo.findDelivery(deliveryId);
    if (delivery?.status !== 'pending') return;
    const { provider } = delivery;
    const attempts = delivery.attempts + 1;
    const failed = (error: string) =>
      this.repo.updateDelivery(deliveryId, { status: 'failed', attempts, error });

    const [row, { codes }, conversion] = await Promise.all([
      this.repo.find(provider),
      this.tracking.get(),
      this.conversions.findById(delivery.conversionId),
    ]);
    const settings = row?.enabled ? this.settings(row, codes) : null;
    if (!settings) return failed('not_connected');
    const subject =
      conversion && (await this.conversions.subject(conversion.entityType, conversion.entityId));
    if (!conversion || !subject || !mayTell(provider, about(conversion)))
      return failed('record_gone');

    const result = await sendConversion(
      provider,
      {
        ...subject,
        event: conversion.event,
        entityId: conversion.entityId,
        // The number the browser told it by, where it did: counted once.
        reference: conversion.entityId,
        happenedAt: conversion.happenedAt,
        value: conversion.value,
        url: new URL(conversion.attribution.landingPath ?? '/', this.env.SITE_URL).toString(),
        source: shownSource(conversion.attribution),
        signals: conversion.attribution.adSignals,
        details: {
          ...(conversion.reference ? { number: conversion.reference } : {}),
          ...subject.details,
        },
      },
      settings,
      { http: this.http },
    );
    if (result.sent)
      return this.repo.updateDelivery(deliveryId, {
        status: 'sent',
        attempts,
        error: null,
        sentAt: this.now(),
      });
    if (!result.again || lastTry) return failed(result.problem);
    await this.repo.updateDelivery(deliveryId, { attempts, error: result.problem });
    throw new Error(`${provider} did not take delivery ${deliveryId}: ${result.problem}`);
  }

  private weekAgo(): Date {
    return new Date(this.now().getTime() - WEEK);
  }

  private async queue(deliveryId: string): Promise<void> {
    await this.jobs.enqueue(SEND_CONVERSION, { deliveryId }, { dedupeKey: deliveryId });
  }

  private dto(row: ConnectionRow, codes: TagCodes, stats?: ProviderStats): MarketingConnectionDto {
    const { provider } = row;
    const code = CODES[provider];
    return {
      provider,
      enabled: row.enabled,
      code: (code && codes[code]) || null,
      hasSecret: row.secret !== null,
      testCode: row.testCode,
      needsTestCode: NEEDS_TEST_CODE.includes(provider),
      url: row.url,
      ready: this.settings(row, codes) !== null,
      events: [...PROVIDERS[provider].events],
      sent: stats?.sent ?? 0,
      failed: stats?.failed ?? 0,
      lastSentAt: stats?.lastSentAt ?? null,
    };
  }

  /** What a platform is told with; null while something it needs is missing. */
  private settings(row: ConnectionRow, codes: TagCodes, test = false): ConversionSettings | null {
    const code = CODES[row.provider];
    const id = code ? codes[code] : row.url;
    // The webhook alone needs no secret: signing it is the project's choice.
    if (!id || (code && !row.secret)) return null;
    const secret = row.secret ? this.box.open(row.secret, sealedFor(row.provider)) : '';
    return { id, secret, testCode: row.testCode, test, now: this.now() };
  }

  /** Refused where it is typed, not found out later by a job. */
  private async checkUrl(url: string): Promise<void> {
    try {
      await assertSafeUrl(url);
    } catch (e) {
      if (!(e instanceof UrlNotAllowedError)) throw e;
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, e.message, {
        field: 'url',
        meta: { reason: e.reason },
      });
    }
  }

  /** Someone who does not exist, to try a connection with. */
  private madeUp(provider: ConversionProviderName): Conversion {
    const at = this.now();
    const [event] = PROVIDERS[provider].events;
    return {
      event: event!,
      entityId: '00000000-0000-4000-8000-000000000000',
      reference: `TEST-${at.getTime()}`,
      happenedAt: at,
      value: event === 'purchase' ? 100 : null,
      name: 'تجربة الربط',
      phone: '+966500000000',
      email: 'test@example.com',
      url: this.env.SITE_URL,
      source: shownSource({
        channel: 'direct',
        utmSource: null,
        utmMedium: null,
        utmCampaign: null,
        utmTerm: null,
        utmContent: null,
        referrer: null,
        landingPath: '/',
      }),
      signals: {
        gaClientId: '123456789.1700000000',
        ip: '8.8.8.8',
        userAgent: 'Mozilla/5.0 (connection test)',
      },
    };
  }
}

const about = ({ event, attribution }: ConversionRow) => ({
  event,
  signals: attribution.adSignals,
});

const incomplete = (provider: ConversionProviderName) =>
  AppError.conflict(
    ERROR_CODES.MARKETING_CONNECTION_INCOMPLETE,
    provider === 'webhook'
      ? 'It needs an address first'
      : `${provider} needs its code among the site’s tracking codes, and its secret`,
  );
// rawasi:feature audit

/** A connection as the activity log keeps it: whether it has a secret, never the secret. */
const shown = ({ secret, ...row }: ConnectionRow) => ({ ...row, hasSecret: secret !== null });
// rawasi:end audit
