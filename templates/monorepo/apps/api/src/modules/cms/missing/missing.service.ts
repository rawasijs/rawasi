import { Inject, Injectable } from '@nestjs/common';
import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { redirectPath } from '../redirects/redirect-paths';
import type { CmsMissingPathDto, RecordMissingPathDto } from './dto/missing.dto';
import {
  CMS_MISSING_REPOSITORY,
  type ICmsMissingRepository,
} from './interfaces/missing.repository.interface';
import type { ICmsMissingService } from './interfaces/missing.service.interface';

const DAY = 86_400_000;
/** How long an address nobody asks for again is kept. */
export const KEEP_MISSING_DAYS = 90;
/** Addresses kept at most: anyone may ask for anything, so one more takes the least asked's place. */
export const MISSING_MAX = 2000;
const PATH_MAX = 300;

/** What robots look for on every site, and what a page asks for by itself: no page anyone lost. */
const NOISE =
  /\.(env|git|sql|zip|t?gz|rar|bak|old|ini|conf|log|ya?ml|xml|json|txt|js|mjs|css|map|ico|png|jpe?g|gif|webp|svg|woff2?)$|\/(\.|wp-|wordpress|xmlrpc|cgi-bin|vendor\/|phpmyadmin|administrator)/i;
/** A previous site's page may end so, and most of what robots try: it counts when a page led there. */
const SCRIPT = /\.(php\d?|aspx?|jsp|cgi)$/i;

/** The addresses visitors asked for and the site does not have: what to redirect next. */
@Injectable()
export class CmsMissingService implements ICmsMissingService {
  constructor(
    @Inject(CMS_MISSING_REPOSITORY) private readonly paths: ICmsMissingRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.paths.findPage({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<CmsMissingPathDto>(rows, total, q.page, q.limit);
  }

  async remove(id: string): Promise<void> {
    if (!(await this.paths.delete(id)))
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Address not found');
  }

  async record(dto: RecordMissingPathDto): Promise<void> {
    const path = redirectPath(dto.path);
    const referrer = pageOf(dto.referrer);
    if (!path || path === '/' || path.length > PATH_MAX || NOISE.test(path)) return;
    if (SCRIPT.test(path) && !referrer) return;
    const at = this.now();
    if (await this.paths.countAgain(path, referrer, at)) return;
    if ((await this.paths.count()) >= MISSING_MAX) await this.paths.dropLeast();
    await this.paths.add(path, referrer, at);
  }

  prune(): Promise<number> {
    return this.paths.deleteBefore(new Date(this.now().getTime() - KEEP_MISSING_DAYS * DAY));
  }
}

/** A page's address without its query, which can say who came; null for anything else. */
function pageOf(raw: string | undefined): string | null {
  if (!raw || !URL.canParse(raw)) return null;
  const { protocol, origin, pathname } = new URL(raw);
  return /^https?:$/.test(protocol) ? `${origin}${pathname}`.slice(0, 500) : null;
}
