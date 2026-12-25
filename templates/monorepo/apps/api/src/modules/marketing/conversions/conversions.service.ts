import { Inject, Injectable, Logger } from '@nestjs/common';
import { sitePathOf } from '@rawasi/cms';
import { attributionOf, campaignKey, inheritedAttribution } from '@rawasi/marketing';
import type { ConversionEvent } from '@rawasi/marketing/server';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { businessToday } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { placeOf } from '../../cms/common/site-pages';
import {
  CMS_TRACKING_SERVICE,
  type ICmsTrackingService,
} from '../../cms/tracking/interfaces/tracking.service.interface';
import { CONVERSION_HAPPENED } from '../connections/jobs/conversion.jobs';
import {
  CONVERSIONS_REPOSITORY,
  type IConversionsRepository,
} from './interfaces/conversions.repository.interface';
import type { Happening, IMarketing } from './interfaces/marketing.interface';

/**
 * What marketing brought, a row a record: someone asked, applied or paid, by which channel and
 * campaign, on which page. The report counts these rows, and the platforms connected are told of
 * each by a job.
 */
@Injectable()
export class ConversionsService implements IMarketing {
  private readonly logger = new Logger(ConversionsService.name);

  constructor(
    @Inject(CONVERSIONS_REPOSITORY) private readonly repo: IConversionsRepository,
    @Inject(CMS_TRACKING_SERVICE) private readonly tracking: ICmsTrackingService,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async happened(what: Happening): Promise<void> {
    await this.quietly(`count ${what.event} of ${what.entityType} ${what.entityId}`, async () => {
      const known = await this.repo.find(what.event, what.entityId);
      if (known)
        return this.repo.update(known.id, { reference: what.reference, value: what.value });
      const made = await this.count(what);
      if (made) await this.jobs.enqueue(CONVERSION_HAPPENED, { conversionId: made.id });
    });
  }

  async undone(event: ConversionEvent, entityId: string): Promise<void> {
    await this.quietly(`take ${event} of ${entityId} back`, () =>
      this.repo.remove(event, entityId),
    );
  }

  private async count(what: Happening): Promise<{ id: string } | null> {
    const [{ consent }, earlier] = await Promise.all([
      this.tracking.get(),
      what.from ? this.repo.firstOf(what.from) : null,
    ]);
    const own = attributionOf(what.source, consent.mode, what.visitor);
    const attribution = inheritedAttribution(own, earlier?.attribution ?? null);
    const happenedAt = what.happenedAt ?? this.now();
    return this.repo.create({
      event: what.event,
      entityType: what.entityType,
      entityId: what.entityId,
      reference: what.reference ?? null,
      value: what.value ?? null,
      pageId:
        what.pageId ??
        // It is the earlier visit's: so is the page that brought them.
        (attribution === own ? null : earlier?.pageId) ??
        (await this.pageOf(attribution.landingPath)),
      attribution,
      campaign: campaignKey(attribution.utmCampaign),
      day: businessToday(happenedAt),
      happenedAt,
    });
  }

  /** The page of the CMS a visit began on, if it was one. */
  private async pageOf(landingPath: string | null): Promise<string | null> {
    const path = sitePathOf(landingPath ?? '');
    if (!path) return null;
    const place = placeOf(path);
    if (place.kind === 'page') return this.repo.pageAt(place.locale, place.slug);
    if (place.kind === 'own' && place.key === 'home') return this.repo.pageAt(place.locale, null);
    return null;
  }

  /** The record is saved already: counting it may fail, and nothing else does. */
  private async quietly(what: string, run: () => Promise<void>): Promise<void> {
    try {
      await run();
    } catch (e) {
      this.logger.error(`Could not ${what}`, e instanceof Error ? e.stack : undefined);
    }
  }
}
