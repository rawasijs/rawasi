import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
  SearchPaginationQueryDto,
} from '@rawasi/nest-common';
import { OrganizationId } from '@rawasi/nest-organizations';
import { SendWhatsAppMessageDto } from '@rawasi/nest-whatsapp';
import { PERMISSIONS } from '../../common/permissions';
import {
  ConnectWhatsAppNumberDto,
  SentWhatsAppMessageDto,
  WhatsAppConversationDto,
  WhatsAppMessageDto,
  WhatsAppNumberDto,
} from './dto/whatsapp.dto';
import { WHATSAPP_SERVICE, type IWhatsAppService } from './interfaces/whatsapp.service.interface';

const P = PERMISSIONS.whatsapp;
const S = PERMISSIONS.whatsappSettings;

/**
 * The organization's WhatsApp: its number, and the conversations with its customers. Meta's
 * webhook (`/whatsapp/webhook`) is @rawasi/nest-whatsapp's.
 */
@ApiTags('whatsapp')
@Controller('whatsapp')
export class WhatsAppController {
  constructor(@Inject(WHATSAPP_SERVICE) private readonly whatsapp: IWhatsAppService) {}

  @Get('number')
  @RequirePermissions(S.view)
  @ApiOperation({ summary: 'The organization’s WhatsApp number, and whether messages can arrive' })
  @ApiOkResponse({ type: WhatsAppNumberDto })
  number(@OrganizationId() organizationId: string) {
    return this.whatsapp.number(organizationId);
  }

  @Put('number')
  @RequirePermissions(S.update)
  @ApiOperation({ summary: 'Connect the organization’s number (checked with Meta first)' })
  @ApiOkResponse({ type: WhatsAppNumberDto })
  @ApiUnprocessableEntityResponse({ description: 'WHATSAPP_NUMBER_REFUSED' })
  @ApiConflictResponse({ description: 'WHATSAPP_NUMBER_TAKEN' })
  connect(@OrganizationId() organizationId: string, @Body() dto: ConnectWhatsAppNumberDto) {
    return this.whatsapp.connect(organizationId, dto);
  }

  @Delete('number')
  @RequirePermissions(S.update)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Disconnect the number (its conversations are kept)' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'WHATSAPP_NOT_CONNECTED' })
  disconnect(@OrganizationId() organizationId: string) {
    return this.whatsapp.disconnect(organizationId);
  }

  @Get('conversations')
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'The conversations with customers, newest first (search: number or name)',
  })
  @ApiPaginatedResponse(WhatsAppConversationDto)
  conversations(@OrganizationId() organizationId: string, @Query() q: SearchPaginationQueryDto) {
    return this.whatsapp.conversations(organizationId, q);
  }

  @Get('conversations/:contact')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'One conversation: the customer, and whether free text may be sent' })
  @ApiOkResponse({ type: WhatsAppConversationDto })
  @ApiNotFoundResponse()
  conversation(@OrganizationId() organizationId: string, @Param('contact') contact: string) {
    return this.whatsapp.conversation(organizationId, contact);
  }

  @Get('conversations/:contact/messages')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A conversation’s messages, newest first' })
  @ApiPaginatedResponse(WhatsAppMessageDto)
  thread(
    @OrganizationId() organizationId: string,
    @Param('contact') contact: string,
    @Query() q: PaginationQueryDto,
  ) {
    return this.whatsapp.thread(organizationId, contact, q);
  }

  @Post('conversations/:contact/messages')
  @RequirePermissions(P.send)
  @ApiOperation({
    summary: 'Send a customer free text (within 24 hours of their message) or an approved template',
  })
  @ApiCreatedResponse({ type: SentWhatsAppMessageDto })
  @ApiConflictResponse({ description: 'WHATSAPP_NOT_CONNECTED, WHATSAPP_WINDOW_CLOSED' })
  @ApiBadGatewayResponse({ description: 'WHATSAPP_SEND_FAILED' })
  send(
    @OrganizationId() organizationId: string,
    @Param('contact') contact: string,
    @Body() dto: SendWhatsAppMessageDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.whatsapp.send(organizationId, contact, dto, me.userId);
  }
}
