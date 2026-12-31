import { createHash, randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import {
  cleanSvg,
  imageSize,
  isSvg,
  sniffFileType,
  SVG_TYPE,
  SvgUnreadableError,
} from '@rawasi/server';
import { cutText, paginated } from '@rawasi/shared';
import { storeUpload, UploadRejectedError, type StorageDriver } from '@rawasi/storage';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { ENV, type Env } from '../../../config/env';
import { isFilm, isImage, MEDIA_TYPES } from '../common/cms.constants';
import { missing } from '../common/content';
import { MediaUrls } from '../common/media-urls';
import { slicesOf } from '../common/slices';
import { CMS_STORAGE } from '../common/storage';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CmsMediaDto,
  CmsMediaFilterDto,
  CmsMediaUseDto,
  UpdateCmsMediaDto,
  UploadCmsMediaDto,
} from './dto/media.dto';
import {
  CMS_MEDIA_REPOSITORY,
  type ICmsMediaRepository,
  type LibraryRow,
} from './interfaces/media.repository.interface';
import type { ICmsMediaService, UploadedFileData } from './interfaces/media.service.interface';
import { uploadedName } from '../../../common/uploaded-name';

export { uploadedName };

/**
 * The media library: images (JPEG, PNG, WebP, GIF, and SVG written again as a drawing alone), films
 * and PDFs, checked by their bytes, stored under a key the API makes, sized when they are images. A
 * file the site still shows is not deleted.
 */
@Injectable()
export class CmsMediaService implements ICmsMediaService, OnModuleInit {
  private readonly logger = new Logger(CmsMediaService.name);

  constructor(
    @Inject(CMS_MEDIA_REPOSITORY) private readonly media: ICmsMediaRepository,
    @Inject(CMS_STORAGE) private readonly storage: StorageDriver,
    private readonly urls: MediaUrls,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<CmsMediaFilterDto>) {
    const { rows, total } = await this.media.findPage({
      search: q.search,
      kind: q.kind,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<CmsMediaDto>(
      rows.map((m) => this.dto(m)),
      total,
      q.page,
      q.limit,
    );
  }

  async get(id: string): Promise<CmsMediaDto> {
    return this.dto(await this.row(id));
  }

  /** Everything that shows a file, the identity first: what stops its deletion, by name. */
  async uses(id: string, q: ListQuery<PaginationQueryDto>) {
    await this.row(id);
    const { logo, films, pages, posts, shared } = await this.media.usage(id);
    const kinds = ['film', 'page', 'post', 'shared'] as const;
    const sizes = [logo ? 1 : 0, films, pages, posts, shared];
    const [look, ...slices] = slicesOf(sizes, (q.page - 1) * q.limit, q.limit);
    const shown = await Promise.all(
      kinds.map(async (kind, i) => {
        const slice = slices[i]!;
        const rows = slice.take ? await this.media.showing(kind, { id, ...slice }) : [];
        return rows.map((row) => ({ kind, ...row }));
      }),
    );
    return paginated<CmsMediaUseDto>(
      [
        ...(look!.take ? [{ kind: 'look' as const, title: null, locale: null, id: null }] : []),
        ...shown.flat(),
      ],
      sizes.reduce((sum, n) => sum + n, 0),
      q.page,
      q.limit,
    );
  }

  async upload(file: UploadedFileData | undefined, dto: UploadCmsMediaDto): Promise<CmsMediaDto> {
    if (!file?.buffer?.length)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'Choose a file', {
        field: 'file',
      });
    const body = new Uint8Array(file.buffer);
    const film = isFilm(sniffFileType(body)?.mime ?? '');
    const maxBytes = (film ? this.env.FILM_MAX_MB : this.env.MEDIA_MAX_MB) * 1024 * 1024;
    if (dto.posterId && !isImage((await this.media.findById(dto.posterId))?.mime ?? ''))
      throw missing('posterId', 'Image');
    let stored: Awaited<ReturnType<typeof storeUpload>> & {
      width?: number | null;
      height?: number | null;
    };
    try {
      stored = isSvg(body)
        ? await this.storeSvg(body, maxBytes)
        : await storeUpload(this.storage, {
            body,
            allowedTypes: MEDIA_TYPES,
            maxBytes,
            keyPrefix: 'cms',
            now: this.now(),
          });
    } catch (e) {
      if (e instanceof SvgUnreadableError)
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.SVG_UNREADABLE,
          'This SVG cannot be read: save it again as a plain SVG',
          { field: 'file', meta: { reason: e.why } },
        );
      if (e instanceof UploadRejectedError)
        throw e.code === 'FILE_TOO_LARGE'
          ? AppError.of(
              HttpStatus.PAYLOAD_TOO_LARGE,
              ERROR_CODES.FILE_TOO_LARGE,
              'The file is too large',
              {
                field: 'file',
                meta: e.meta,
              },
            )
          : AppError.of(
              HttpStatus.BAD_REQUEST,
              ERROR_CODES.FILE_TYPE_NOT_ALLOWED,
              'Upload an image (JPEG, PNG, WebP, GIF, SVG), a film (MP4, WebM) or a PDF',
              { field: 'file', meta: e.meta },
            );
      throw e;
    }
    const size = stored.mime === SVG_TYPE ? stored : isImage(stored.mime) ? imageSize(body) : null;
    const name = cutText(
      dto.name || uploadedName(file.originalname).trim() || `file.${stored.ext}`,
      200,
    );
    try {
      const row = await this.media.create({
        key: stored.key,
        name,
        mime: stored.mime,
        size: stored.size,
        width: size?.width ?? null,
        height: size?.height ?? null,
        alt: dto.alt ?? '',
        sha256: stored.sha256,
        posterId: film ? (dto.posterId ?? null) : null,
      });
      return this.dto(row);
    } catch (e) {
      // No row, no file: nothing would ever serve or delete it.
      await this.storage.delete(stored.key).catch(() => undefined);
      throw e;
    }
  }

  /** An SVG has no bytes that name it (`storeUpload` takes none): what is kept is what was read. */
  private async storeSvg(file: Uint8Array, maxBytes: number) {
    if (file.byteLength > maxBytes) throw new UploadRejectedError('FILE_TOO_LARGE', { maxBytes });
    const { body, width, height } = cleanSvg(file);
    const now = this.now();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const key = `cms/${now.getUTCFullYear()}/${month}/${randomUUID()}.svg`;
    await this.storage.put(key, body, { contentType: SVG_TYPE });
    const sha256 = createHash('sha256').update(body).digest('hex');
    return { key, mime: SVG_TYPE, ext: 'svg', size: body.byteLength, sha256, width, height };
  }

  async update(id: string, dto: UpdateCmsMediaDto): Promise<CmsMediaDto> {
    await this.row(id);
    const row = await this.media.update(id, {
      ...(dto.alt !== undefined ? { alt: dto.alt } : {}),
      ...(dto.name !== undefined ? { name: dto.name } : {}),
    });
    return this.dto(row);
  }

  onModuleInit(): void {
    this.trash.hooks('cms-media', {
      purge: async (files) => {
        for (const key of files) await this.storage.delete(key);
      },
    });
  }

  async remove(id: string): Promise<void> {
    const media = await this.row(id);
    const usage = await this.media.usage(id);
    if (usage.pages > 0 || usage.posts > 0 || usage.shared > 0 || usage.logo || usage.films > 0)
      throw AppError.of(
        HttpStatus.CONFLICT,
        ERROR_CODES.CMS_MEDIA_IN_USE,
        'The site still shows this file',
        {
          meta: usage,
        },
      );
    // The file itself stays in the storage until the trash is emptied of it.
    await this.trash.remove(
      { type: 'cms-media', model: 'CmsMedia', id, title: media.name, files: [media.key] },
      (tx) => this.media.delete(id, tx),
    );
  }

  private async row(id: string): Promise<LibraryRow> {
    const media = await this.media.findById(id);
    if (!media) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'File not found');
    return media;
  }

  private dto(m: LibraryRow): CmsMediaDto {
    return { ...this.urls.ref(m), size: m.size, createdAt: m.createdAt, updatedAt: m.updatedAt };
  }
}
