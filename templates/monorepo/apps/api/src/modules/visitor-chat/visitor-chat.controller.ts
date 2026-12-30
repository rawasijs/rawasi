import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public, RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { visitorOf, type IncomingRequest } from '@rawasi/server';
// rawasi:feature marketing
import { namedVisitor } from '@rawasi/server';
// rawasi:end marketing
import { PERMISSIONS } from '../../common/permissions';
import { ENV, type Env } from '../../config/env';
import {
  AskChatDto,
  ChatAnswerDto,
  ChatListQueryDto,
  ChatLocaleQueryDto,
  ChatRequestDto,
  ChatRequestedDto,
  ChatSettingsDto,
  ChatStatusDto,
  UpdateChatSettingsDto,
  VisitorChatDto,
  VisitorChatSummaryDto,
} from './dto/visitor-chat.dto';
import {
  VISITOR_CHAT_SERVICE,
  type IVisitorChatService,
} from './interfaces/visitor-chat.interface';

/** What one visitor may send a minute (each chat and each day has its own limit too). */
export const CHAT_LIMIT = { default: { limit: 10, ttl: 60_000 } };

/** The site's chat with its visitors: `@Public`, they have no account; limited per visitor. */
@ApiTags('site')
@Public()
@Controller('site/chat')
export class SiteChatController {
  constructor(
    @Inject(VISITOR_CHAT_SERVICE) private readonly chat: IVisitorChatService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get()
  @ApiOperation({ summary: 'The chat as the team set it; none while it is off' })
  @ApiOkResponse({ type: ChatStatusDto })
  status(@Query() q: ChatLocaleQueryDto) {
    return this.chat.status(q.locale);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle(CHAT_LIMIT)
  @ApiOperation({ summary: 'Ask the site’s assistant, in a new chat or one gone on with' })
  @ApiOkResponse({ type: ChatAnswerDto })
  @ApiServiceUnavailableResponse({ description: 'CHAT_OFF, AI_DISABLED' })
  @ApiTooManyRequestsResponse({
    description: 'CHAT_ENOUGH, AI_LIMIT_REACHED, RATE_LIMITED',
  })
  @ApiBadGatewayResponse({ description: 'AI_PROVIDER_ERROR' })
  ask(@Body() dto: AskChatDto, @Req() req: IncomingRequest) {
    return this.chat.ask(dto, visitorOf(req, this.env.SITE_API_KEY));
  }

  @Post('request')
  @Throttle(CHAT_LIMIT)
  @ApiOperation({ summary: 'Leave a name and a mobile in the chat: a message, and its number' })
  @ApiCreatedResponse({ type: ChatRequestedDto })
  @ApiTooManyRequestsResponse()
  request(
    @Body() dto: ChatRequestDto,
    // rawasi:feature marketing
    @Req() req: IncomingRequest,
    // rawasi:end marketing
  ) {
    return this.chat.request(
      dto,
      // rawasi:feature marketing
      namedVisitor(req, this.env.SITE_API_KEY),
      // rawasi:end marketing
    );
  }
}

const { visitorChat: CHATS, visitorChatSettings: SETTINGS } = PERMISSIONS;

/** The chat's settings, and what visitors asked: what they look for, and what the site leaves out. */
@ApiTags('visitor-chat')
@Controller('visitor-chat')
export class VisitorChatController {
  constructor(@Inject(VISITOR_CHAT_SERVICE) private readonly chat: IVisitorChatService) {}

  @Get('settings')
  @RequirePermissions(SETTINGS.view)
  @ApiOperation({ summary: 'How the site’s chat with visitors is set' })
  @ApiOkResponse({ type: ChatSettingsDto })
  settings() {
    return this.chat.settings();
  }

  @Put('settings')
  @RequirePermissions(SETTINGS.update)
  @ApiOperation({ summary: 'Turn the site’s chat on or off, its words, instructions and limits' })
  @ApiOkResponse({ type: ChatSettingsDto })
  saveSettings(@Body() dto: UpdateChatSettingsDto) {
    return this.chat.saveSettings(dto);
  }

  @Get('chats')
  @RequirePermissions(CHATS.view)
  @ApiOperation({ summary: 'Visitors’ chats, the latest first (search in what was said)' })
  @ApiPaginatedResponse(VisitorChatSummaryDto)
  list(@Query() q: ChatListQueryDto) {
    return this.chat.list(q);
  }

  @Get('chats/:id')
  @RequirePermissions(CHATS.view)
  @ApiOperation({ summary: 'A visitor’s chat, all of it' })
  @ApiOkResponse({ type: VisitorChatDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.chat.get(id);
  }

  @Delete('chats/:id')
  @RequirePermissions(CHATS.delete)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a visitor’s chat for good' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.chat.remove(id);
  }
}
