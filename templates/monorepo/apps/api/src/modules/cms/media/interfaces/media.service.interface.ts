import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CmsMediaDto,
  CmsMediaFilterDto,
  CmsMediaUseDto,
  UpdateCmsMediaDto,
  UploadCmsMediaDto,
} from '../dto/media.dto';

export const CMS_MEDIA_SERVICE = Symbol('CMS_MEDIA_SERVICE');

/** An uploaded file as the request gives it (multer, kept in memory). */
export interface UploadedFileData {
  buffer: Buffer;
  originalname: string;
  size: number;
}

export interface ICmsMediaService {
  list(q: ListQuery<CmsMediaFilterDto>): Promise<Paginated<CmsMediaDto>>;
  get(id: string): Promise<CmsMediaDto>;
  uses(id: string, q: ListQuery<PaginationQueryDto>): Promise<Paginated<CmsMediaUseDto>>;
  upload(file: UploadedFileData | undefined, dto: UploadCmsMediaDto): Promise<CmsMediaDto>;
  update(id: string, dto: UpdateCmsMediaDto): Promise<CmsMediaDto>;
  remove(id: string): Promise<void>;
}
