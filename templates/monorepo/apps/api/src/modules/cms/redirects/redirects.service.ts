import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { sitePathOf } from '@rawasi/cms';
import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { isUniqueViolation } from '../../../database/prisma-errors';
import type { CmsRedirect } from '../../../generated/prisma';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import {
  CMS_MISSING_REPOSITORY,
  type ICmsMissingRepository,
} from '../missing/interfaces/missing.repository.interface';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CmsRedirectDto,
  CreateCmsRedirectDto,
  UpdateCmsRedirectDto,
} from './dto/redirect.dto';
import {
  CMS_REDIRECTS_REPOSITORY,
  type ICmsRedirectsRepository,
} from './interfaces/redirects.repository.interface';
import type { ICmsRedirectsService } from './interfaces/redirects.service.interface';
import { redirectPath, redirectTarget } from './redirect-paths';

const invalid = (field: 'fromPath' | 'toPath', message: string) =>
  AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, message, { field });

/**
 * Old addresses sent on to new ones (301): a previous site's pages, a section moved. A page's or
 * post's own slug change needs none: its old address follows it by itself.
 */
@Injectable()
export class CmsRedirectsService implements ICmsRedirectsService {
  constructor(
    @Inject(CMS_REDIRECTS_REPOSITORY) private readonly redirects: ICmsRedirectsRepository,
    @Inject(CMS_MISSING_REPOSITORY) private readonly missing: ICmsMissingRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.redirects.findPage({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<CmsRedirectDto>(await this.dtos(rows), total, q.page, q.limit);
  }

  async get(id: string): Promise<CmsRedirectDto> {
    return this.dto(await this.row(id));
  }

  async create(dto: CreateCmsRedirectDto): Promise<CmsRedirectDto> {
    const data = this.checked(dto.fromPath, dto.toPath);
    return this.dto(await this.write(() => this.redirects.create(data)));
  }

  async update(id: string, dto: UpdateCmsRedirectDto): Promise<CmsRedirectDto> {
    const redirect = await this.row(id);
    const data = this.checked(dto.fromPath ?? redirect.fromPath, dto.toPath ?? redirect.toPath);
    return this.dto(await this.write(() => this.redirects.update(id, data)));
  }

  async remove(id: string): Promise<void> {
    const { fromPath } = await this.row(id);
    await this.trash.remove(
      { type: 'cms-redirects', model: 'CmsRedirect', id, title: fromPath },
      (tx) => this.redirects.delete(id, tx),
    );
  }

  async resolve(path: string): Promise<string | null> {
    const from = redirectPath(path);
    return from ? ((await this.redirects.findByPath(from))?.toPath ?? null) : null;
  }

  /** Each with what it opens on the site: one question for all of them. */
  private async dtos(rows: readonly CmsRedirect[]): Promise<CmsRedirectDto[]> {
    const targets = await this.links.targetsOf(rows.map((r) => r.toPath));
    return rows.map((r) => {
      const path = sitePathOf(r.toPath);
      return { ...r, target: targets.find((t) => t.path === path) ?? null };
    });
  }

  private async dto(row: CmsRedirect): Promise<CmsRedirectDto> {
    const [dto] = await this.dtos([row]);
    return dto!;
  }

  private checked(fromRaw: string, toRaw: string) {
    const fromPath = redirectPath(fromRaw);
    if (!fromPath) throw invalid('fromPath', 'A path on the site, starting with /');
    const toPath = redirectTarget(toRaw);
    if (!toPath) throw invalid('toPath', 'A path on the site, or an https:// address');
    if (toPath.startsWith('/') && redirectPath(toPath) === fromPath)
      throw invalid('toPath', 'An address cannot lead to itself');
    return { fromPath, toPath };
  }

  private async row(id: string): Promise<CmsRedirect> {
    const redirect = await this.redirects.findById(id);
    if (!redirect) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Redirect not found');
    return redirect;
  }

  private async write(fn: () => Promise<CmsRedirect>): Promise<CmsRedirect> {
    try {
      const redirect = await fn();
      // It leads somewhere now: nobody asks for it in vain any more.
      await this.missing.deletePath(redirect.fromPath);
      return redirect;
    } catch (e) {
      if (isUniqueViolation(e))
        throw AppError.conflict(
          ERROR_CODES.CMS_REDIRECT_TAKEN,
          'This address has a redirect',
          'fromPath',
        );
      throw e;
    }
  }
}
