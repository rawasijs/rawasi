import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  type Type,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppError, PaginationQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { BASE_ERROR_CODES, paginated } from '@rawasi/shared';
import type { RouteAuth } from './auth';
import { SendWhatsAppMessageDto } from './dto';
import { verifySubscription } from './whatsapp-deps';
import { WhatsAppService } from './whatsapp.service';

export interface WhatsAppPermissions {
  view: string;
  send: string;
}

interface RawRequest {
  rawBody?: Buffer;
  headers: Record<string, string | string[] | undefined>;
}

const CONTACT = /^\+?[1-9]\d{7,14}$/;

/**
 * The module's routes, built with the project's auth decorators and permission keys: the webhook,
 * and the inbox unless `inbox` is false.
 */
export function createWhatsAppController(
  auth: RouteAuth,
  permissions: WhatsAppPermissions,
  options: { inbox?: boolean } = {},
): Type<unknown> {
  @ApiTags('whatsapp')
  @Controller('whatsapp')
  class WhatsAppWebhookController {
    constructor(protected readonly whatsapp: WhatsAppService) {}

    // Open by design: Meta calls it, and the signature is checked instead.
    @Get('webhook')
    @auth.public()
    @ApiOperation({ summary: 'Meta webhook subscription check' })
    challenge(@Query() query: Record<string, unknown>): string {
      const challenge = this.whatsapp.subscriptionChallenge(query, verifySubscription);
      if (challenge === null) throw new ForbiddenException();
      return challenge;
    }

    // Open by design: Meta calls it; every call must carry a valid X-Hub-Signature-256.
    @Post('webhook')
    @auth.public()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Meta webhook: messages and delivery statuses' })
    async receive(@Req() req: RawRequest, @Body() body: unknown) {
      const header = req.headers['x-hub-signature-256'];
      if (!this.whatsapp.verifySignature(req.rawBody, Array.isArray(header) ? header[0] : header)) {
        throw AppError.of(
          HttpStatus.UNAUTHORIZED,
          BASE_ERROR_CODES.UNAUTHENTICATED,
          'Invalid webhook signature',
        );
      }
      return this.whatsapp.receive(body);
    }
  }
  if (options.inbox === false) return WhatsAppWebhookController;

  @ApiTags('whatsapp')
  @Controller('whatsapp')
  class WhatsAppController extends WhatsAppWebhookController {
    @Get('conversations')
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'WhatsApp conversations, newest first' })
    async conversations(@Query() q: SearchPaginationQueryDto) {
      const { data, total } = await this.whatsapp.conversations({
        page: q.page,
        limit: q.limit,
        ...(q.search ? { search: q.search } : {}),
      });
      return paginated(data, total, q.page, q.limit);
    }

    @Get('conversations/:contact/messages')
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'One conversation’s messages, newest first' })
    async thread(@Param('contact') contact: string, @Query() q: PaginationQueryDto) {
      if (!CONTACT.test(contact))
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          BASE_ERROR_CODES.VALIDATION_ERROR,
          'contact must be an international number',
          { field: 'contact' },
        );
      const { data, total } = await this.whatsapp.thread(contact, { page: q.page, limit: q.limit });
      return paginated(data, total, q.page, q.limit);
    }

    @Post('conversations/:contact/messages')
    @auth.require(permissions.send)
    @ApiOperation({ summary: 'Send free text (within 24 hours) or an approved template' })
    send(@Param('contact') contact: string, @Body() dto: SendWhatsAppMessageDto) {
      if (!CONTACT.test(contact))
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          BASE_ERROR_CODES.VALIDATION_ERROR,
          'contact must be an international number',
          { field: 'contact' },
        );
      const to = `+${contact.replace(/^\+/, '')}`;
      return dto.template
        ? this.whatsapp.sendTemplate(to, dto.template, dto.language ?? 'ar', dto.params ?? [])
        : this.whatsapp.sendText(to, dto.text!);
    }
  }
  return WhatsAppController;
}
