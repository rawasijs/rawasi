import { Inject, Injectable } from '@nestjs/common';
import { asJson, soundLink } from '../common/content';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import type { CmsTrackingDto, UpdateCmsTrackingDto } from './dto/tracking.dto';
import type { ICmsTrackingService } from './interfaces/tracking.service.interface';
import { readTracking } from './tracking';

/** The platforms that measure the site's visitors, and how they are asked before any of them does. */
@Injectable()
export class CmsTrackingService implements ICmsTrackingService {
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
  ) {}

  async get(): Promise<CmsTrackingDto> {
    const tracking = readTracking((await this.settings.find())?.tracking);
    const { link } = tracking.consent;
    return { ...tracking, links: await this.links.targetsOf(link ? [link] : []) };
  }

  async update({ codes, consent }: UpdateCmsTrackingDto): Promise<CmsTrackingDto> {
    const link = consent.link ? soundLink(consent.link, 'consent.link') : null;
    await this.settings.saveTracking(asJson({ codes, consent: { ...consent, link } }));
    return this.get();
  }
}
