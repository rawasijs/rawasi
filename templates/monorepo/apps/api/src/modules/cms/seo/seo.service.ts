import { Inject, Injectable } from '@nestjs/common';
import { blocksToText, seoChecks, seoScore } from '@rawasi/cms';
import type { ListQuery } from '@rawasi/nest-common';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { asJson, blocksOf, sitePath, type ContentKind } from '../common/content';
import { SECTIONS } from '../common/sections';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import type {
  CmsSeoHealthDto,
  CmsSeoQueryDto,
  CmsSeoSettingsDto,
  SeoEntryDto,
} from './dto/seo.dto';
import {
  CMS_SEO_REPOSITORY,
  type ICmsSeoRepository,
  type SeoRow,
} from './interfaces/seo.repository.interface';
import type { ICmsSeoService } from './interfaces/seo.service.interface';
import { readSeo } from './seo';

/** Entries of each kind a health report reads, the newest changes first. */
export const HEALTH_MAX = 500;
/** From this score an entry is in good shape (`seoLevel`). */
const GOOD = 80;

/** How the site does in search: its settings for search engines, and a score for each entry. */
@Injectable()
export class CmsSeoService implements ICmsSeoService {
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly site: ICmsSettingsRepository,
    @Inject(CMS_SEO_REPOSITORY) private readonly entries: ICmsSeoRepository,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async settings(): Promise<CmsSeoSettingsDto> {
    return readSeo((await this.site.find())?.seo);
  }

  async update(dto: CmsSeoSettingsDto): Promise<CmsSeoSettingsDto> {
    // The IndexNow key stays the same: search engines know the site by it.
    const kept = ((await this.site.find())?.seo as { indexNowKey?: unknown } | null)?.indexNowKey;
    await this.site.saveSeo(
      asJson({ ...dto, ...(typeof kept === 'string' ? { indexNowKey: kept } : {}) }),
    );
    return this.settings();
  }

  async health(q: ListQuery<CmsSeoQueryDto>): Promise<CmsSeoHealthDto> {
    const [row, { pages, posts }] = await Promise.all([
      this.site.find(),
      this.entries.live({ locale: q.locale, now: this.now(), take: HEALTH_MAX }),
    ]);
    const all = [...pages, ...posts];
    const bare = new Set(
      await this.entries.withoutAlt([...new Set(all.flatMap((e) => e.mediaIds))]),
    );
    const { titlePattern } = readSeo(row?.seo);
    const name = row?.name as { ar?: string; en?: string | null } | undefined;
    const siteName = (locale: string) =>
      (locale === 'en' ? name?.en : null) || name?.ar || this.env.APP_NAME;
    const report = (kind: ContentKind, e: SeoRow): SeoEntryDto => {
      const blocks = blocksOf(e.blocks);
      const described = new Set(
        blocks.flatMap((b) => (b.type === 'image' && b.alt ? [b.mediaId] : [])),
      );
      const checks = seoChecks({
        siteName: siteName(e.locale),
        titlePattern,
        seoTitle: e.seoTitle,
        title: e.title,
        seoDescription: e.seoDescription,
        fallbackDescription: e.excerpt,
        hasImage: !!(e.coverId ?? row?.logoId),
        translated: !!e.translationOfId || e.translations.length > 0,
        noindex: e.noindex,
        words: blocksToText(blocks, SECTIONS).split(/\s+/).filter(Boolean).length,
        imagesWithoutAlt: e.mediaIds.filter((id) => bare.has(id) && !described.has(id)).length,
      });
      return {
        id: e.id,
        kind,
        locale: e.locale,
        title: e.title,
        path: sitePath(kind, e.locale, e.slug, e.folder),
        score: seoScore(checks),
        problems: checks.filter((c) => c.level !== 'good'),
      };
    };
    const reports = [
      ...pages.map((e) => report('page', e)),
      ...posts.map((e) => report('post', e)),
    ].sort((a, b) => a.score - b.score || a.title.localeCompare(b.title, 'ar'));
    const total = reports.length;
    const start = (q.page - 1) * q.limit;
    return {
      data: reports.slice(start, start + q.limit),
      total,
      score: total ? Math.round(reports.reduce((sum, r) => sum + r.score, 0) / total) : 0,
      weak: reports.filter((r) => r.score < GOOD).length,
    };
  }
}
