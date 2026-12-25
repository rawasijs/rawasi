import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { campaignKey, campaignName, type MarketingChannel } from '@rawasi/marketing';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import { compareArabic, paginated, searchKey } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { before, daysOf, lengthOf, type Period } from '../common/days';
import {
  addUp,
  byChannel,
  byWorth,
  NOTHING,
  resultsOf,
  totalOf,
  type Counts,
} from '../common/results';
import type { ChannelResultsDto } from '../common/results.dto';
import { spentByDay, spentIn } from '../common/spending';
import { campaignNames } from './campaigns';
import {
  REPORT_DAYS,
  type CampaignOptionDto,
  type CampaignReportQueryDto,
  type CampaignResultsDto,
  type MarketingReportDto,
  type ReportQueryDto,
} from './dto/report.dto';
import {
  COUNTS_REPOSITORY,
  type ICountsRepository,
  type SourceKey,
} from './interfaces/counts.repository.interface';
import type { IMarketingReportService } from './interfaces/report.service.interface';

type SourceCounts = SourceKey & Partial<Counts>;

/** What marketing cost and what it brought, by where people came from. */
@Injectable()
export class MarketingReportService implements IMarketingReportService {
  constructor(@Inject(COUNTS_REPOSITORY) private readonly repo: ICountsRepository) {}

  async report(q: ReportQueryDto): Promise<MarketingReportDto> {
    const period = checked(q);
    const [now, earlier, days] = await Promise.all([
      this.sources(period),
      this.sources(before(period)),
      this.days(period),
    ]);
    return {
      total: resultsOf(totalOf(now)),
      previous: resultsOf(totalOf(earlier)),
      channels: channelsOf(now),
      days,
    };
  }

  async campaigns(q: ListQuery<CampaignReportQueryDto>) {
    const period = checked(q);
    const [sources, names] = await Promise.all([this.sources(period), campaignNames(this.repo)]);
    const wanted = sources.filter(
      (r) => r.campaign !== '' && (q.channel === undefined || r.channel === q.channel),
    );
    const search = searchKey(q.search ?? '');
    const rows = [...addUp(wanted, (r) => r.campaign)]
      .map(([key, counts]) => ({ key, counts, name: names.get(key)?.name ?? campaignName(key) }))
      .filter((c) => searchKey(`${c.name} ${c.key}`).includes(search))
      .sort((a, b) => byWorth(a.counts, b.counts) || compareArabic(a.name, b.name));
    const shown = rows.slice((q.page - 1) * q.limit, q.page * q.limit);
    return paginated<CampaignResultsDto>(
      shown.map(({ key, name, counts }) => ({
        key,
        name,
        ...resultsOf(counts),
        channels: channelsOf(wanted.filter((r) => r.campaign === key)),
        pages: names.get(key)?.pages ?? [],
      })),
      rows.length,
      q.page,
      q.limit,
    );
  }

  async lookup(q: ListQuery<LookupQueryDto>) {
    const search = searchKey(q.search ?? '');
    const names = await campaignNames(this.repo);
    const all: CampaignOptionDto[] = [...names].map(([id, c]) => ({ id, label: c.name }));
    const chosen = q.page === 1 ? all.filter((c) => q.includeIds?.includes(c.id)) : [];
    const found = all.filter((c) => searchKey(`${c.label} ${c.id}`).includes(search));
    const shown = found.slice((q.page - 1) * q.limit, q.page * q.limit);
    return paginated<CampaignOptionDto>(
      [...chosen, ...shown.filter((c) => !chosen.includes(c))],
      found.length,
      q.page,
      q.limit,
    );
  }

  /** Everything that came or was spent in a period, by channel and campaign. */
  private async sources(period: Period): Promise<SourceCounts[]> {
    const [counted, bills] = await Promise.all([
      this.repo.bySource(period),
      this.repo.spends(period),
    ]);
    return [
      ...counted,
      ...bills.map((bill) => ({
        channel: bill.channel,
        campaign: campaignKey(bill.campaign),
        ...spentIn(bill, period),
      })),
    ];
  }

  private async days(period: Period) {
    const [counted, bills] = await Promise.all([this.repo.byDay(period), this.repo.spends(period)]);
    const rows: ({ day: string } & Partial<Counts>)[] = [
      ...counted,
      ...bills.flatMap((bill) => spentByDay(bill, period)),
    ];
    const byDay = addUp(rows, (r) => r.day);
    return daysOf(period).map((day) => ({ day, ...(byDay.get(day) ?? NOTHING) }));
  }
}

const channelsOf = (rows: readonly SourceCounts[]): ChannelResultsDto[] =>
  [...addUp(rows, (r): MarketingChannel | null => r.channel)]
    .sort(([a, brought], [b, other]) => byWorth(brought, other) || byChannel(a, b))
    .map(([channel, counts]) => ({ channel, ...resultsOf(counts) }));

/** The period, refused backwards or longer than a year. */
function checked({ from, to }: Period): Period {
  const days = lengthOf({ from, to });
  if (days < 1 || days > REPORT_DAYS)
    throw AppError.of(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      `A period of 1 to ${REPORT_DAYS} days`,
      { field: 'to' },
    );
  return { from, to };
}
