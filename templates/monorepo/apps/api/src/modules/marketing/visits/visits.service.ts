import { Inject, Injectable } from '@nestjs/common';
import { campaignKey, channelOf } from '@rawasi/marketing';
import { businessToday } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import type { RecordMarketingContactDto, RecordMarketingVisitDto } from './dto/visit.dto';
import {
  MARKETING_VISITS_REPOSITORY,
  type IMarketingVisitsRepository,
  type IMarketingVisitsService,
  type VisitCounts,
  type VisitKey,
} from './interfaces/visits.interface';

/**
 * The counters one day may have. An advert names its campaign in its link, where anyone may write
 * anything: past these, a name never seen that day is counted without it.
 */
export const COUNTERS_A_DAY = 500;

/**
 * What the site's visits came by, and what they pressed: counters for a day, nothing about who (no
 * cookie, no address, no click's id), so they need nobody's consent.
 */
@Injectable()
export class MarketingVisitsService implements IMarketingVisitsService {
  constructor(
    @Inject(MARKETING_VISITS_REPOSITORY) private readonly repo: IMarketingVisitsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async visited({ isNew, isNewToPage, ...at }: RecordMarketingVisitDto): Promise<void> {
    const key = await this.keyOf(at);
    const counts: VisitCounts = {
      ...(isNew ? { started: 1 } : {}),
      // A page's own visits: the site's other pages have no report of theirs.
      ...(isNewToPage && key.page ? { visits: 1 } : {}),
    };
    if (Object.keys(counts).length > 0) await this.add(key, counts);
  }

  async contacted(at: RecordMarketingContactDto): Promise<void> {
    await this.add(await this.keyOf(at), { contacts: 1 });
  }

  private async keyOf({ pageId, ...at }: RecordMarketingContactDto): Promise<VisitKey> {
    const source = at.source ?? {};
    return {
      day: businessToday(this.now()),
      page: pageId && (await this.repo.hasPage(pageId)) ? pageId : '',
      channel: channelOf({
        source: source.utmSource,
        medium: source.utmMedium,
        referrer: source.referrer,
        clicks: source.click ? { [source.click]: 'yes' } : {},
      }),
      campaign: campaignKey(source.utmCampaign),
    };
  }

  private async add(key: VisitKey, counts: VisitCounts): Promise<void> {
    if (await this.repo.addTo(key, counts)) return;
    const many = key.campaign !== '' && (await this.repo.countOf(key.day)) >= COUNTERS_A_DAY;
    await this.repo.add(many ? { ...key, campaign: '' } : key, counts);
  }
}
