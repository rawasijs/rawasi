import type { CmsMedia } from '../../../../generated/prisma';
import type { CmsMediaUseDto, MEDIA_KINDS } from '../dto/media.dto';
import type { Db } from '../../../../database/prisma.service';
import type { Slice } from '../../common/slices';

export const CMS_MEDIA_REPOSITORY = Symbol('CMS_MEDIA_REPOSITORY');

/** A file as the library lists it: a film with where its first frame is. */
export type LibraryRow = CmsMedia & { poster?: { key: string } | null };
export type MediaKind = (typeof MEDIA_KINDS)[number];
export type MediaData = Omit<CmsMedia, 'id' | 'createdAt' | 'updatedAt' | 'searchText'>;

export interface ICmsMediaRepository {
  findPage(
    q: { search?: string; kind?: MediaKind; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: LibraryRow[]; total: number }>;
  findById(id: string, db?: Db): Promise<LibraryRow | null>;
  findByKey(key: string, db?: Db): Promise<CmsMedia | null>;
  create(data: MediaData, db?: Db): Promise<LibraryRow>;
  update(id: string, data: Partial<Pick<CmsMedia, 'alt' | 'name'>>, db?: Db): Promise<LibraryRow>;
  delete(id: string, db?: Db): Promise<void>;
  /** Where a file is shown: how many pages, posts and films, and whether the identity uses it. */
  usage(
    id: string,
    db?: Db,
  ): Promise<{ pages: number; posts: number; shared: number; logo: boolean; films: number }>;
  /** The films, the pages or the posts that show it, the last changed first. */
  showing(
    kind: 'film' | 'page' | 'post' | 'shared',
    q: { id: string } & Slice,
    db?: Db,
  ): Promise<Omit<CmsMediaUseDto, 'kind'>[]>;
}
