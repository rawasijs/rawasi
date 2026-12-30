import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery } from '@rawasi/nest-common';
import { compareArabic, pickLocalized, type Locale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { checkBlocks } from '../../cms/common/content';
import type { CmsPageSummaryDto } from '../../cms/pages/dto/page.dto';
import {
  CMS_PAGES_SERVICE,
  type ICmsPagesService,
} from '../../cms/pages/interfaces/pages.service.interface';
import { before, daysOf, lastDays } from '../common/days';
import {
  addUp,
  byChannel,
  byWorth,
  NOTHING,
  rateOf,
  totalOf,
  type Counts,
} from '../common/results';
import { campaignNames } from '../report/campaigns';
import {
  COUNTS_REPOSITORY,
  type ICountsRepository,
} from '../report/interfaces/counts.repository.interface';
import type {
  CreateMarketingPageDto,
  MarketingPageDto,
  MarketingPageFilterDto,
  MarketingPageNumbersDto,
  MarketingPageReportDto,
  MarketingPageRowDto,
  MarketingTemplateDto,
  UpdateMarketingPageDto,
} from './dto/page.dto';
import {
  MARKETING_PAGES_REPOSITORY,
  type CampaignOfPage,
  type IMarketingPagesRepository,
} from './interfaces/pages.repository.interface';
import type { IMarketingPagesService } from './interfaces/pages.service.interface';
import { PAGE_TEMPLATES, templateBlocks } from './templates';

/** What brought people to a page: the busiest only. */
const SOURCES = 12;

/**
 * Campaigns' pages: pages of the CMS made for an advert, started from a template, each with what it
 * brought. They are written, published and deleted as any page is (`/cms/pages`); what is kept here
 * is what a page is for.
 */
@Injectable()
export class MarketingPagesService implements IMarketingPagesService {
  constructor(
    @Inject(CMS_PAGES_SERVICE) private readonly pages: ICmsPagesService,
    @Inject(MARKETING_PAGES_REPOSITORY) private readonly repo: IMarketingPagesRepository,
    @Inject(COUNTS_REPOSITORY) private readonly counts: ICountsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  templates(locale: Locale): MarketingTemplateDto[] {
    return PAGE_TEMPLATES.map((t) => ({
      key: t.key,
      name: pickLocalized(t.name, locale),
      purpose: pickLocalized(t.purpose, locale),
      audience: pickLocalized(t.audience, locale),
      sections: t.parts(locale, '').map((p) => p.section),
    }));
  }

  async list({ days, ...q }: ListQuery<MarketingPageFilterDto>) {
    const page = await this.pages.list({ ...q, campaign: true });
    const ids = page.data.map((p) => p.id);
    const [marks, rows] = await Promise.all([
      this.repo.findMany(ids),
      this.counts.byPage(ids, lastDays(days, this.now())),
    ]);
    const counts = addUp(rows, (r) => r.pageId);
    return {
      ...page,
      data: page.data.map((p): MarketingPageRowDto => ({
        ...dto(p, marks.find((m) => m.pageId === p.id) ?? null),
        numbers: numbersOf(counts.get(p.id) ?? NOTHING),
      })),
    };
  }

  async get(id: string): Promise<MarketingPageDto> {
    const [page, mark] = await Promise.all([this.pages.get(id), this.repo.find(id)]);
    if (!mark) throw notOne();
    return dto(page, mark);
  }

  async create(input: CreateMarketingPageDto, userId: string): Promise<MarketingPageDto> {
    const template = PAGE_TEMPLATES.find((t) => t.key === input.template);
    if (!template)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'No such template', {
        field: 'template',
      });
    const locale = input.locale ?? 'ar';
    const page = await this.pages.create(
      {
        locale,
        title: input.title,
        slug: input.slug || undefined,
        blocks: checkBlocks(templateBlocks(template, locale, input.title)),
        // Reached from its adverts: search engines are given the site's own pages.
        noindex: true,
        frame: input.frame ?? 'minimal',
      },
      userId,
    );
    const mark = {
      campaign: input.campaign ?? null,
      audience: input.audience ?? pickLocalized(template.audience, locale),
    };
    await this.repo.save(page.id, mark);
    return dto(page, mark);
  }

  async save(id: string, input: UpdateMarketingPageDto): Promise<MarketingPageDto> {
    const page = await this.pages.get(id);
    await this.repo.save(id, {
      ...(input.campaign !== undefined ? { campaign: input.campaign } : {}),
      ...(input.audience !== undefined ? { audience: input.audience } : {}),
    });
    return dto(page, await this.repo.find(id));
  }

  async duplicate(id: string, userId: string): Promise<MarketingPageDto> {
    const { audience } = await this.get(id);
    const copy = await this.pages.duplicate(id, userId);
    const mark = { campaign: null, audience };
    await this.repo.save(copy.id, mark);
    return dto(copy, mark);
  }

  async release(id: string): Promise<void> {
    if (!(await this.repo.find(id))) throw notOne();
    await this.repo.remove(id);
  }

  async report(id: string, days: number): Promise<MarketingPageReportDto> {
    // Any page of the site has one: 404 when there is no such page.
    await this.pages.get(id);
    const period = lastDays(days, this.now());
    const [byDay, sources, earlier, names] = await Promise.all([
      this.counts.byDay({ ...period, pageId: id }),
      this.counts.bySource({ ...period, pageId: id }),
      this.counts.bySource({ ...before(period), pageId: id }),
      campaignNames(this.counts),
    ]);
    const counted = addUp(byDay, (r) => r.day);
    return {
      numbers: numbersOf(totalOf(sources)),
      previous: numbersOf(totalOf(earlier)),
      days: daysOf(period).map((day) => ({ day, ...peopleOf(counted.get(day) ?? NOTHING) })),
      sources: [...addUp(sources, (r) => JSON.stringify([r.channel, r.campaign]))]
        .map(([key, counts]) => {
          const { channel, campaign } = sources.find(
            (r) => JSON.stringify([r.channel, r.campaign]) === key,
          )!;
          return { channel, campaign, counts };
        })
        .sort(
          (a, b) =>
            byWorth(a.counts, b.counts) ||
            byChannel(a.channel, b.channel) ||
            compareArabic(a.campaign, b.campaign),
        )
        .slice(0, SOURCES)
        .map(({ channel, campaign, counts }) => ({
          channel,
          campaign: names.get(campaign)?.name ?? (campaign || null),
          ...numbersOf(counts),
        })),
    };
  }
}

const notOne = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not a campaign’s page');

const peopleOf = ({ visits, contacts, leads, applications, purchases }: Counts) => ({
  visits,
  contacts,
  leads,
  applications,
  purchases,
});
const numbersOf = (counts: Counts): MarketingPageNumbersDto => ({
  ...peopleOf(counts),
  leadRate: rateOf(counts.visits, counts.leads),
});

/** A page as the lists show it, without its body, and what it is for. */
const dto = (page: CmsPageSummaryDto, mark: CampaignOfPage | null): MarketingPageDto => ({
  id: page.id,
  locale: page.locale,
  slug: page.slug,
  folder: page.folder,
  path: page.path,
  title: page.title,
  status: page.status,
  state: page.state,
  publishedAt: page.publishedAt,
  translationOfId: page.translationOfId,
  translatedTo: page.translatedTo,
  url: page.url,
  isHome: page.isHome,
  updatedBy: page.updatedBy,
  updatedAt: page.updatedAt,
  campaign: mark?.campaign ?? null,
  audience: mark?.audience ?? null,
});
