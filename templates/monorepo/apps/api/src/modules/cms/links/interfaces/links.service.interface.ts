import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type {
  BrokenLinkDto,
  LinkLookupQueryDto,
  LinkSourceDto,
  LinkSourcesQueryDto,
  LinkTargetDto,
} from '../dto/link.dto';
import type { VisitorLinks } from '../visitor-links';

export const CMS_LINKS_SERVICE = Symbol('CMS_LINKS_SERVICE');

export interface ICmsLinksService {
  /** The pages of the site to link to, by name: its own, then the CMS's. */
  lookup(q: ListQuery<LinkLookupQueryDto>): Promise<Paginated<LinkTargetDto>>;
  /** What is at one address of the site. */
  target(path: string): Promise<LinkTargetDto>;
  /** What these links open of the site, each address once; a link that leaves it is left out. */
  targetsOf(hrefs: readonly string[]): Promise<LinkTargetDto[]>;
  /** The site's own links as someone reading it in `locale` gets them. */
  visitorLinks(hrefs: readonly string[], locale: Locale): Promise<VisitorLinks>;
  /** What leads to an address: to the entry there, by its old addresses too. */
  sources(q: ListQuery<LinkSourcesQueryDto>): Promise<Paginated<LinkSourceDto>>;
  /** The links visitors meet that open nothing. */
  broken(q: ListQuery<PaginationQueryDto>): Promise<Paginated<BrokenLinkDto>>;
}
