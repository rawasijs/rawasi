import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CreateMarketingSpendDto,
  MarketingSpendDto,
  MarketingSpendFilterDto,
  UpdateMarketingSpendDto,
} from './dto/spend.dto';
import {
  MARKETING_SPENDS_REPOSITORY,
  type IMarketingSpendsRepository,
} from './interfaces/spends.repository.interface';
import type { IMarketingSpendsService } from './interfaces/spends.service.interface';

/** What was paid for adverts: written down from each platform's bill, joined to what they brought. */
@Injectable()
export class MarketingSpendsService implements IMarketingSpendsService {
  constructor(
    @Inject(MARKETING_SPENDS_REPOSITORY) private readonly spends: IMarketingSpendsRepository,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<MarketingSpendFilterDto>) {
    const { rows, total } = await this.spends.findPage({
      search: q.search,
      channel: q.channel,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<MarketingSpendDto> {
    const spend = await this.spends.findById(id);
    if (!spend) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Spend not found');
    return spend;
  }

  async create(dto: CreateMarketingSpendDto): Promise<MarketingSpendDto> {
    const made = await this.spends.create({
      channel: dto.channel,
      campaign: dto.campaign ?? null,
      startsOn: dto.startsOn,
      endsOn: dto.endsOn,
      amount: dto.amount,
      clicks: dto.clicks ?? null,
      impressions: dto.impressions ?? null,
      note: dto.note ?? null,
    });
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'marketing-spends',
      entityId: made.id,
      action: 'created',
      after: { ...made },
    });
    // rawasi:end audit
    return made;
  }

  async update(id: string, dto: UpdateMarketingSpendDto): Promise<MarketingSpendDto> {
    const before = await this.get(id);
    // Only one of its two days was sent: checked against the one that stays.
    if ((dto.endsOn ?? before.endsOn) < (dto.startsOn ?? before.startsOn))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'It ends before it starts',
        { field: 'endsOn', meta: { rule: 'notBefore' } },
      );
    const after = await this.spends.update(id, dto);
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'marketing-spends',
      entityId: id,
      action: 'updated',
      before: { ...before },
      after: { ...after },
    });
    // rawasi:end audit
    return after;
  }

  async remove(id: string): Promise<void> {
    const gone = await this.get(id);
    await this.trash.remove(
      {
        type: 'marketing-spends',
        model: 'MarketingSpend',
        id,
        title: [gone.campaign ?? gone.channel, gone.startsOn].join(' · '),
      },
      (tx) => this.spends.delete(id, tx),
    );
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'marketing-spends',
      entityId: id,
      action: 'deleted',
      before: { ...gone },
    });
    // rawasi:end audit
  }
}
