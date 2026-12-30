import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Localized } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { ENV, type Env } from '../../../config/env';
import type { Prisma } from '../../../generated/prisma';
import { isImage } from '../common/cms.constants';
import { missing } from '../common/content';
import { MediaUrls } from '../common/media-urls';
import type { CmsSettingsDto, SocialLinksDto, UpdateCmsSettingsDto } from './dto/settings.dto';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from './interfaces/settings.repository.interface';
import type { ICmsSettingsService } from './interfaces/settings.service.interface';
import { readOffices } from './offices';

const localized = (value: Prisma.JsonValue | null | undefined): Localized | null =>
  value && typeof value === 'object' && !Array.isArray(value) && typeof value.ar === 'string'
    ? { ar: value.ar, en: typeof value.en === 'string' ? value.en : null }
    : null;

/**
 * The site's own details (one row): its name and lines in both languages, logo, home page, how to
 * reach it, its offices, its accounts. Before the first save, the name is APP_NAME.
 */
@Injectable()
export class CmsSettingsService implements ICmsSettingsService {
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    private readonly urls: MediaUrls,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async get(): Promise<CmsSettingsDto> {
    const row = await this.settings.find();
    return {
      name: localized(row?.name) ?? { ar: this.env.APP_NAME, en: null },
      tagline: localized(row?.tagline),
      description: localized(row?.description),
      address: localized(row?.address),
      logo: this.urls.refOrNull(row?.logo),
      homePage: row?.homePage ?? null,
      email: row?.email ?? null,
      phone: row?.phone ?? null,
      whatsapp: row?.whatsapp ?? null,
      social: (row?.social ?? {}) as SocialLinksDto,
      offices: readOffices(row?.offices),
      siteUrl: this.env.SITE_URL,
      updatedAt: row?.updatedAt ?? null,
    };
  }

  async update(dto: UpdateCmsSettingsDto): Promise<CmsSettingsDto> {
    if (dto.logoId) {
      const mime = await this.settings.mediaMime(dto.logoId);
      if (!mime) throw missing('logoId', 'Image');
      if (!isImage(mime))
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.FILE_TYPE_NOT_ALLOWED,
          'Choose an image',
          {
            field: 'logoId',
          },
        );
    }
    if (dto.homePageId && (await this.settings.pageLocale(dto.homePageId)) !== 'ar')
      throw missing('homePageId', 'Arabic page');
    const social = Object.fromEntries(
      Object.entries(dto.social ?? {}).filter(([, v]) => typeof v === 'string' && v),
    );
    await this.settings.save({
      name: dto.name,
      tagline: dto.tagline ?? null,
      description: dto.description ?? null,
      address: dto.address ?? null,
      // Chosen with the identity (/cms/look): left as it is unless it is sent.
      logoId: dto.logoId,
      homePageId: dto.homePageId ?? null,
      email: dto.email?.toLowerCase() ?? null,
      phone: dto.phone ?? null,
      whatsapp: dto.whatsapp ?? null,
      social,
      // Left as they are unless they are sent.
      offices: dto.offices?.map((o) => ({
        name: o.name,
        address: o.address ?? null,
        mapUrl: o.mapUrl,
        phone: o.phone ?? null,
      })),
    });
    return this.get();
  }
}
