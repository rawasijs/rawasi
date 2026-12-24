import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { safeHref } from '@rawasi/cms';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { isImage } from '../common/cms.constants';
import { asJson, missing } from '../common/content';
import { MediaUrls } from '../common/media-urls';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import type { CmsLookDto, UpdateCmsLookDto } from './dto/look.dto';
import type { ICmsLookService } from './interfaces/look.service.interface';
import { fitRow, lookLinks, readLook } from './look';

/**
 * The identity, changed from the admin and worn at once by the site and the admin both: logos,
 * the tab's icon, colours, fonts, corners, the header and the footer.
 */
@Injectable()
export class CmsLookService implements ICmsLookService {
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
    private readonly urls: MediaUrls,
  ) {}

  async get(): Promise<CmsLookDto> {
    const row = await this.settings.find();
    const look = readLook(row?.look);
    return {
      ...look,
      links: await this.links.targetsOf(lookLinks(look).map((l) => l.href)),
      logo: this.urls.refOrNull(row?.logo),
      darkLogo: this.urls.refOrNull(row?.darkLogo),
      icon: this.urls.refOrNull(row?.icon),
    };
  }

  async update({ logoId, darkLogoId, iconId, ...look }: UpdateCmsLookDto): Promise<CmsLookDto> {
    for (const [field, id] of Object.entries({ logoId, darkLogoId, iconId })) {
      if (!id) continue;
      const mime = await this.settings.mediaMime(id);
      if (!mime) throw missing(field, 'Image');
      if (!isImage(mime))
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.FILE_TYPE_NOT_ALLOWED,
          'Choose an image',
          { field },
        );
    }
    const { button, notice } = look.header;
    const header = {
      ...look.header,
      button: button ? { ...button, href: link(button.href, 'header.button.href') } : null,
      notice: notice
        ? { ...notice, href: notice.href ? link(notice.href, 'header.notice.href') : null }
        : null,
    };
    const footer = {
      ...look.footer,
      rows: look.footer.rows.map((row, r) =>
        fitRow({
          ...row,
          cells: row.cells.map((cell, c) => ({
            ...cell,
            items: cell.items.map((it, i) => ({
              kind: it.kind,
              title: it.title ?? null,
              text: it.kind === 'text' ? (it.text ?? null) : null,
              button:
                it.kind === 'button' && it.button
                  ? {
                      ...it.button,
                      href: link(
                        it.button.href,
                        `footer.rows.${r}.cells.${c}.items.${i}.button.href`,
                      ),
                    }
                  : null,
            })),
          })),
        }),
      ),
    };
    await this.settings.saveLook({
      logoId: logoId ?? null,
      darkLogoId: darkLogoId ?? null,
      iconId: iconId ?? null,
      look: asJson({ ...look, header, footer }),
    });
    return this.get();
  }
}

/** A link as the site may follow it, or a 400 on its field. */
function link(value: string, field: string): string {
  const href = safeHref(value);
  if (!href)
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'A link is a path on the site or an https:// address',
      { field },
    );
  return href;
}
