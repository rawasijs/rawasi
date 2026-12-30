import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { drawnAt, isMapEmbed, mapOf } from '@rawasi/cms';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { Outside, OutsideError } from '../../../common/outside';
import { isImage } from '../common/cms.constants';
import { asJson, missing, soundLink } from '../common/content';
import { MediaUrls } from '../common/media-urls';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import type {
  CmsLookDto,
  FooterItemDto,
  FooterMapDto,
  SavedFooterRowDto,
  UpdateCmsLookDto,
} from './dto/look.dto';
import type { ICmsLookService } from './interfaces/look.service.interface';
import { fitRow, footerMediaIds, lookLinks, readLook, type KeptItem, type KeptRow } from './look';

/**
 * The identity, changed from the admin and worn at once by the site and the admin both: logos,
 * the tab's icon, colours, fonts, corners, the header and the footer (its map, pictures and
 * licences too).
 */
@Injectable()
export class CmsLookService implements ICmsLookService {
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
    private readonly urls: MediaUrls,
    private readonly outside: Outside,
  ) {}

  async get(): Promise<CmsLookDto> {
    const row = await this.settings.find();
    const look = readLook(row?.look);
    return {
      ...look,
      footer: { ...look.footer, rows: await this.shown(look.footer.rows) },
      links: await this.links.targetsOf(lookLinks(look).map((l) => l.href)),
      logo: this.urls.refOrNull(row?.logo),
      darkLogo: this.urls.refOrNull(row?.darkLogo),
      icon: this.urls.refOrNull(row?.icon),
    };
  }

  /** The footer's rows, each picture and mark beside its id. */
  private async shown(rows: KeptRow[]): Promise<SavedFooterRowDto[]> {
    const files = await this.settings.media(footerMediaIds(rows));
    const media = (id: string | null | undefined) =>
      this.urls.refOrNull(files.find((f) => f.id === id));
    return rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => ({
        ...cell,
        items: cell.items.map((it) => ({
          ...it,
          images: it.images.map((x) => ({ ...x, media: media(x.mediaId) })),
          licences: it.licences.map((x) => ({ ...x, media: media(x.mediaId) })),
        })),
      })),
    }));
  }

  async update({ logoId, darkLogoId, iconId, ...look }: UpdateCmsLookDto): Promise<CmsLookDto> {
    for (const [field, id] of Object.entries({ logoId, darkLogoId, iconId })) {
      if (!id) continue;
      const mime = await this.settings.mediaMime(id);
      if (!mime) throw missing(field, 'Image');
      if (!isImage(mime)) throw notAnImage(field);
    }
    const { button, notice } = look.header;
    const header = {
      ...look.header,
      button: button ? { ...button, href: soundLink(button.href, 'header.button.href') } : null,
      notice: notice
        ? { ...notice, href: notice.href ? soundLink(notice.href, 'header.notice.href') : null }
        : null,
    };
    const footer = { ...look.footer, rows: await this.rows(look.footer.rows) };
    await this.settings.saveLook({
      logoId: logoId ?? null,
      darkLogoId: darkLogoId ?? null,
      iconId: iconId ?? null,
      look: asJson({ ...look, header, footer }),
    });
    return this.get();
  }

  /** The footer's rows as they are kept: each item only what its kind shows, its links checked. */
  private async rows(rows: UpdateCmsLookDto['footer']['rows']): Promise<KeptRow[]> {
    const before = readLook((await this.settings.find())?.look).footer.rows;
    const maps = before.flatMap((r) => r.cells.flatMap((c) => c.items.flatMap((i) => i.map ?? [])));
    const kept = await Promise.all(
      rows.map(async (row, r) =>
        fitRow({
          ...row,
          cells: await Promise.all(
            row.cells.map(async (cell, c) => ({
              ...cell,
              items: await Promise.all(
                cell.items.map((it, i) =>
                  this.item(it, `footer.rows.${r}.cells.${c}.items.${i}`, maps),
                ),
              ),
            })),
          ),
        }),
      ),
    );
    await this.checkPictures(rows);
    return kept;
  }

  private async item(it: FooterItemDto, at: string, maps: KeptMap[]): Promise<KeptItem> {
    return {
      kind: it.kind,
      title: it.title ?? null,
      text: it.kind === 'text' ? (it.text ?? null) : null,
      button:
        it.kind === 'button' && it.button
          ? { ...it.button, href: soundLink(it.button.href, `${at}.button.href`) }
          : null,
      map: it.kind === 'map' && it.map ? await this.map(it.map, `${at}.map.url`, maps) : null,
      images:
        it.kind === 'images'
          ? (it.images ?? []).map((x, n) => ({
              mediaId: x.mediaId,
              alt: x.alt ?? null,
              href: x.href ? soundLink(x.href, `${at}.images.${n}.href`) : null,
            }))
          : [],
      size: it.size ?? 'medium',
      licences:
        it.kind === 'licences'
          ? (it.licences ?? []).map((x, n) => ({
              name: x.name,
              number: x.number ?? null,
              mediaId: x.mediaId ?? null,
              href: x.href ? soundLink(x.href, `${at}.licences.${n}.href`) : null,
            }))
          : [],
    };
  }

  /**
   * A place's link, and the map drawn of it. A short link (`maps.app.goo.gl`) says nothing by
   * itself: it is followed once, when it is new; when that finds nothing, the link stands alone.
   */
  private async map(typed: FooterMapDto, field: string, maps: KeptMap[]): Promise<KeptMap> {
    const found = mapOf(typed.url);
    if (!found)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'Give a link to a place on Google Maps',
        { field },
      );
    // The code of «Embed a map» wins, now or when it was first given: it draws the place as chosen.
    const known = isMapEmbed(typed.url)
      ? null
      : maps.find((m) => m.url === found.url && m.embed)?.embed;
    const embed = known ?? found.embed ?? (typed.show ? await this.follow(found.url) : null);
    return { url: found.url, address: typed.address ?? null, show: typed.show, embed };
  }

  private async follow(url: string): Promise<string | null> {
    try {
      const landed = await this.outside.leadsTo(url, (at) => drawnAt(at) !== null);
      return landed && drawnAt(landed);
    } catch (e) {
      if (e instanceof OutsideError) return null;
      throw e;
    }
  }

  /** Every picture and mark is an image of the library. */
  private async checkPictures(rows: UpdateCmsLookDto['footer']['rows']): Promise<void> {
    const named = rows.flatMap((row, r) =>
      row.cells.flatMap((cell, c) =>
        cell.items.flatMap((it, i) =>
          (['images', 'licences'] as const).flatMap((part) =>
            it.kind === part
              ? (it[part] ?? []).flatMap((x, n) =>
                  x.mediaId
                    ? [
                        {
                          id: x.mediaId,
                          field: `footer.rows.${r}.cells.${c}.items.${i}.${part}.${n}.mediaId`,
                        },
                      ]
                    : [],
                )
              : [],
          ),
        ),
      ),
    );
    const files = await this.settings.media([...new Set(named.map((x) => x.id))]);
    for (const { id, field } of named) {
      const file = files.find((f) => f.id === id);
      if (!file) throw missing(field, 'Image');
      if (!isImage(file.mime)) throw notAnImage(field);
    }
  }
}

type KeptMap = NonNullable<KeptItem['map']>;

const notAnImage = (field: string) =>
  AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.FILE_TYPE_NOT_ALLOWED, 'Choose an image', {
    field,
  });
