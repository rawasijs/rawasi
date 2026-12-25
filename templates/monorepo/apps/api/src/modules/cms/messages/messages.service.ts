import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
// rawasi:feature marketing
import type { Visitor } from '@rawasi/server';
// rawasi:end marketing
import { paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
// rawasi:feature marketing
import {
  MARKETING,
  type IMarketing,
} from '../../marketing/conversions/interfaces/marketing.interface';
// rawasi:end marketing
// rawasi:feature follow-ups
import { FOLLOW_UPS, type IFollowUps } from '../../follow-ups/interfaces/follow-ups.interface';
import { followUpState } from '../../follow-ups/state';
// rawasi:end follow-ups
import type {
  CmsMessageDto,
  CmsMessageFilterDto,
  CmsMessageReceivedDto,
  CreateCmsMessageDto,
  UpdateCmsMessageDto,
} from './dto/message.dto';
import {
  CMS_MESSAGES_REPOSITORY,
  type CmsMessageRow,
  type ICmsMessagesRepository,
} from './interfaces/messages.repository.interface';
import type { ICmsMessagesService } from './interfaces/messages.service.interface';
import { CMS_MESSAGE_RECEIVED } from './jobs/message-received.job';

/** What visitors send, from the contact page or a page's own form: kept for the team, and emailed. */
@Injectable()
export class CmsMessagesService implements ICmsMessagesService {
  constructor(
    @Inject(CMS_MESSAGES_REPOSITORY) private readonly messages: ICmsMessagesRepository,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature marketing
    @Inject(MARKETING) private readonly marketing: IMarketing,
    // rawasi:end marketing
    // rawasi:feature follow-ups
    @Inject(FOLLOW_UPS) private readonly followUps: IFollowUps,
    // rawasi:end follow-ups
  ) {}

  async list(q: ListQuery<CmsMessageFilterDto>) {
    const { rows, total } = await this.messages.findPage({
      search: q.search,
      status: q.status,
      pageId: q.pageId,
      // rawasi:feature marketing
      channel: q.channel,
      // rawasi:end marketing
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map((row) => this.shown(row)),
      total,
      q.page,
      q.limit,
    );
  }

  async get(id: string): Promise<CmsMessageDto> {
    return this.shown(await this.row(id));
  }

  async update(id: string, dto: UpdateCmsMessageDto): Promise<CmsMessageDto> {
    const message = await this.row(id);
    if (dto.read === (message.readAt !== null)) return this.shown(message);
    return this.shown(await this.messages.setReadAt(id, dto.read ? this.now() : null));
  }

  async remove(id: string): Promise<void> {
    await this.row(id);
    await this.messages.delete(id);
  }

  async receive(
    dto: CreateCmsMessageDto,
    // rawasi:feature marketing
    visitor: Visitor | null = null,
    // rawasi:end marketing
  ): Promise<CmsMessageReceivedDto> {
    // A robot filled the field people never see: answered like anyone, kept by no one.
    if (dto.website) return { id: randomUUID() };
    if (!dto.email && !dto.mobile)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CMS_MESSAGE_CONTACT_REQUIRED,
        'Leave an email or a mobile number to answer you on',
        { field: 'email' },
      );
    // A page taken away while it was open is no reason to lose who wrote from it.
    const from = dto.pageId && (await this.messages.hasPage(dto.pageId)) ? dto.pageId : null;
    const message = await this.messages.create({
      name: dto.name,
      email: dto.email?.toLowerCase() ?? null,
      mobile: dto.mobile ?? null,
      subject: dto.subject ?? null,
      body: dto.body ?? '',
      locale: dto.locale ?? 'ar',
      pageId: from,
    });
    // rawasi:feature marketing
    await this.marketing.happened({
      event: 'lead',
      entityType: 'cms-messages',
      entityId: message.id,
      source: dto.source,
      visitor,
      pageId: from,
    });
    // rawasi:end marketing
    // rawasi:feature follow-ups
    await this.followUps.opened('cms-messages', message.id);
    // rawasi:end follow-ups
    await this.jobs.enqueue(CMS_MESSAGE_RECEIVED, { messageId: message.id });
    return { id: message.id };
  }

  /** A message as the staff read it. */
  private shown(message: CmsMessageRow): CmsMessageDto {
    return {
      ...message,
      // rawasi:feature follow-ups
      followUp: message.followUp && followUpState(message.followUp, this.now()),
      // rawasi:end follow-ups
    };
  }

  private async row(id: string): Promise<CmsMessageRow> {
    const message = await this.messages.findById(id);
    if (!message) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Message not found');
    return message;
  }
}
