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
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import {
  AssistantReplyDto,
  AssistantStatusDto,
  ConfirmAssistantProposalDto,
  AssistantConversationDto,
  AssistantConversationSummaryDto,
  AssistantProposalResultDto,
  AssistantQuestionDto,
} from './dto/assistant.dto';
import {
  ASSISTANT_SERVICE,
  type AssistantCaller,
  type IAssistantService,
} from './interfaces/assistant.service.interface';
import { accessOf } from '../../common/access';

type Request = { headers: Record<string, string | string[] | undefined> };
const P = PERMISSIONS.assistant;

function callerOf(principal: Principal, request: Request): AssistantCaller {
  const language = request.headers['accept-language'];
  const locale = (Array.isArray(language) ? language[0] : language)?.startsWith('en') ? 'en' : 'ar';
  return { principal, headers: request.headers, locale, ...accessOf(principal, request) };
}

/** The assistant: a person's conversations, and the changes it proposes for their Yes. */
@ApiTags('assistant')
@Controller('assistant')
export class AssistantController {
  constructor(@Inject(ASSISTANT_SERVICE) private readonly assistant: IAssistantService) {}

  @Get()
  @RequirePermissions(P.use)
  @ApiOperation({ summary: 'Whether the assistant is on, and this month’s tokens' })
  @ApiOkResponse({ type: AssistantStatusDto })
  status(@CurrentPrincipal() me: Principal, @Req() req: Request) {
    return this.assistant.status(callerOf(me, req));
  }

  @Get('conversations')
  @RequirePermissions(P.use)
  @ApiOperation({ summary: 'My conversations, the latest first' })
  @ApiPaginatedResponse(AssistantConversationSummaryDto)
  conversations(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Query() q: PaginationQueryDto,
  ) {
    return this.assistant.conversations(callerOf(me, req), q);
  }

  @Post('conversations')
  @RequirePermissions(P.use)
  @ApiOperation({ summary: 'Ask in a new conversation' })
  @ApiCreatedResponse({ type: AssistantReplyDto })
  @ApiServiceUnavailableResponse({ description: 'ASSISTANT_DISABLED' })
  @ApiTooManyRequestsResponse({ description: 'ASSISTANT_BUDGET_EXCEEDED, AI_LIMIT_REACHED' })
  @ApiBadGatewayResponse({ description: 'AI_PROVIDER_ERROR' })
  start(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Body() body: AssistantQuestionDto,
  ) {
    return this.assistant.send(callerOf(me, req), null, body.text);
  }

  @Get('conversations/:id')
  @RequirePermissions(P.use)
  @ApiOperation({ summary: 'A conversation: what was said, and a change waiting for a Yes' })
  @ApiOkResponse({ type: AssistantConversationDto })
  conversation(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.assistant.conversation(callerOf(me, req), id);
  }

  @Post('conversations/:id/messages')
  @RequirePermissions(P.use)
  @ApiOperation({ summary: 'Ask again in a conversation (a change waiting is set aside)' })
  @ApiCreatedResponse({ type: AssistantReplyDto })
  @ApiServiceUnavailableResponse({ description: 'ASSISTANT_DISABLED' })
  @ApiTooManyRequestsResponse({ description: 'ASSISTANT_BUDGET_EXCEEDED, AI_LIMIT_REACHED' })
  @ApiBadGatewayResponse({ description: 'AI_PROVIDER_ERROR' })
  send(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AssistantQuestionDto,
  ) {
    return this.assistant.send(callerOf(me, req), id, body.text);
  }

  @Post('conversations/:id/confirm')
  @RequirePermissions(P.use)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Yes: run the change the assistant proposed, as me' })
  @ApiOkResponse({ type: AssistantProposalResultDto })
  @ApiConflictResponse({ description: 'ASSISTANT_NO_PROPOSAL' })
  confirm(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ConfirmAssistantProposalDto,
  ) {
    return this.assistant.confirm(callerOf(me, req), id, body.id);
  }

  @Post('conversations/:id/dismiss')
  @RequirePermissions(P.use)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'No: set the proposed change aside' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'ASSISTANT_NO_PROPOSAL' })
  dismiss(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.assistant.dismiss(callerOf(me, req), id);
  }

  @Delete('conversations/:id')
  @RequirePermissions(P.use)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a conversation' })
  @ApiNoContentResponse()
  remove(
    @CurrentPrincipal() me: Principal,
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.assistant.remove(callerOf(me, req), id);
  }
}
