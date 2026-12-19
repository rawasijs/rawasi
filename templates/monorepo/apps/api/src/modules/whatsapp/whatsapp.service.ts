import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery, PaginationQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import {
  WhatsAppService as WhatsAppSender,
  type SendWhatsAppMessageDto,
} from '@rawasi/nest-whatsapp';
import { SecretBox } from '@rawasi/server';
import { paginated } from '@rawasi/shared';
import { canReplyFreely, WhatsAppClient, WhatsAppError } from '@rawasi/whatsapp';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { isUniqueViolation } from '../../database/prisma-errors';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import type {
  ConnectWhatsAppNumberDto,
  WhatsAppConversationDto,
  WhatsAppMessageDto,
  WhatsAppNumberDto,
} from './dto/whatsapp.dto';
import {
  WHATSAPP_REPOSITORY,
  type ConversationRow,
  type IWhatsAppRepository,
  type WhatsAppNumberRow,
} from './interfaces/whatsapp.repository.interface';
import type { IWhatsAppService } from './interfaces/whatsapp.service.interface';
import { sealContext, WHATSAPP_GRAPH } from './whatsapp-graph';

export const WEBHOOK_PATH = '/api/v1/whatsapp/webhook';

/** A customer's WhatsApp number: international digits, `+` or not. */
const CONTACT = /^\+?([1-9]\d{7,14})$/;

const notConnected = () =>
  AppError.conflict(ERROR_CODES.WHATSAPP_NOT_CONNECTED, 'Connect the WhatsApp number first');

/**
 * Each organization's WhatsApp: one Business number (its token sealed), the conversations with
 * its customers, and replies through @rawasi/nest-whatsapp (free text within the 24 hours, an
 * approved template after them). Every query names the organization.
 */
@Injectable()
export class WhatsAppService implements IWhatsAppService {
  constructor(
    @Inject(WHATSAPP_REPOSITORY) private readonly repo: IWhatsAppRepository,
    private readonly sender: WhatsAppSender,
    private readonly secrets: SecretBox,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(WHATSAPP_GRAPH) private readonly graph: typeof fetch,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  private numberDto(row: WhatsAppNumberRow | null): WhatsAppNumberDto {
    return {
      connected: row !== null,
      phoneNumberId: row?.phoneNumberId ?? null,
      displayPhone: row?.displayPhone ?? null,
      verifiedName: row?.verifiedName ?? null,
      connectedAt: row?.connectedAt ?? null,
      webhookReady: Boolean(this.env.WHATSAPP_APP_SECRET && this.env.WHATSAPP_VERIFY_TOKEN),
      webhookPath: WEBHOOK_PATH,
    };
  }

  private conversationDto(row: ConversationRow): WhatsAppConversationDto {
    const { lastInboundAt, ...rest } = row;
    return { ...rest, canReply: canReplyFreely(lastInboundAt, this.now()) };
  }

  private contactOf(raw: string): string {
    const digits = CONTACT.exec(raw.trim())?.[1];
    if (!digits)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'contact must be an international number',
        { field: 'contact' },
      );
    return digits;
  }

  async number(organizationId: string) {
    return this.numberDto(await this.repo.numberOf(organizationId));
  }

  /** Asks Meta for the number with the token (so a wrong one is refused here), then keeps both. */
  async connect(organizationId: string, dto: ConnectWhatsAppNumberDto) {
    const other = await this.repo.numberByPhone(dto.phoneNumberId);
    if (other && other.organizationId !== organizationId) throw this.taken();
    const client = new WhatsAppClient({
      phoneNumberId: dto.phoneNumberId,
      accessToken: dto.accessToken,
      apiVersion: this.env.WHATSAPP_API_VERSION,
      fetch: this.graph,
    });
    let info: Record<string, unknown>;
    try {
      info = await client.request(
        `/${encodeURIComponent(dto.phoneNumberId)}?fields=display_phone_number,verified_name`,
        { method: 'GET' },
      );
    } catch (e) {
      if (!(e instanceof WhatsAppError)) throw e;
      throw AppError.of(
        HttpStatus.UNPROCESSABLE_ENTITY,
        ERROR_CODES.WHATSAPP_NUMBER_REFUSED,
        'Meta refused this number or its token',
        { meta: { code: e.code, reason: e.reason } },
      );
    }
    const before = await this.repo.numberOf(organizationId);
    const row: WhatsAppNumberRow = {
      organizationId,
      phoneNumberId: dto.phoneNumberId,
      displayPhone:
        typeof info.display_phone_number === 'string'
          ? info.display_phone_number
          : dto.phoneNumberId,
      verifiedName: typeof info.verified_name === 'string' ? info.verified_name : null,
      accessToken: this.secrets.seal(dto.accessToken, sealContext(organizationId)),
      connectedAt: this.now(),
    };
    try {
      await this.repo.saveNumber(row);
    } catch (e) {
      if (isUniqueViolation(e)) throw this.taken();
      throw e;
    }
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'whatsapp-settings',
      entityId: organizationId,
      action: before ? 'updated' : 'created',
      description: row.displayPhone,
      before: before
        ? { phoneNumberId: before.phoneNumberId, displayPhone: before.displayPhone }
        : null,
      after: { phoneNumberId: row.phoneNumberId, displayPhone: row.displayPhone },
      scopeId: organizationId,
    });
    // rawasi:end audit
    return this.numberDto(row);
  }

  private taken() {
    return AppError.conflict(
      ERROR_CODES.WHATSAPP_NUMBER_TAKEN,
      'Another organization has connected this number',
      'phoneNumberId',
    );
  }

  /** The number goes (its token with it); the conversations stay with the organization. */
  async disconnect(organizationId: string) {
    const before = await this.repo.numberOf(organizationId);
    if (!before || !(await this.repo.removeNumber(organizationId))) throw notConnected();
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'whatsapp-settings',
      entityId: organizationId,
      action: 'deleted',
      description: before.displayPhone,
      before: { phoneNumberId: before.phoneNumberId, displayPhone: before.displayPhone },
      scopeId: organizationId,
    });
    // rawasi:end audit
  }

  async conversations(organizationId: string, q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.repo.conversations(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map((r) => this.conversationDto(r)),
      total,
      q.page,
      q.limit,
    );
  }

  async conversation(organizationId: string, contact: string) {
    const row = await this.repo.conversation(organizationId, this.contactOf(contact));
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No conversation with this number');
    return this.conversationDto(row);
  }

  async thread(organizationId: string, contact: string, q: ListQuery<PaginationQueryDto>) {
    const { rows, total } = await this.repo.thread(organizationId, this.contactOf(contact), {
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map((r): WhatsAppMessageDto => ({
        id: r.id,
        direction: r.direction,
        type: r.type,
        text: r.text,
        status: r.status as WhatsAppMessageDto['status'],
        at: r.at,
        sentBy: r.sentBy,
      })),
      total,
      q.page,
      q.limit,
    );
  }

  /** Free text within the 24 hours (WHATSAPP_WINDOW_CLOSED after), or an approved template. */
  async send(organizationId: string, contact: string, dto: SendWhatsAppMessageDto, userId: string) {
    const to = `+${this.contactOf(contact)}`;
    const number = await this.repo.numberOf(organizationId);
    if (!number) throw notConnected();
    const options = { from: number.phoneNumberId, now: this.now() };
    const { messageId } = dto.template
      ? await this.sender.sendTemplate(
          to,
          dto.template,
          dto.language ?? 'ar',
          dto.params ?? [],
          options,
        )
      : await this.sender.sendText(to, dto.text ?? '', options);
    if (messageId) await this.repo.markSentBy(organizationId, messageId, userId);
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'whatsapp',
      entityId: to,
      action: 'created',
      description: dto.template ? `${to}: [${dto.template}]` : to,
      after: dto.template ? { template: dto.template } : { type: 'text' },
      scopeId: organizationId,
    });
    // rawasi:end audit
    return { messageId };
  }
}
