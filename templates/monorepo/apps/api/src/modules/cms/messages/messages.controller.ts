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
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsMessageDto, CmsMessageFilterDto, UpdateCmsMessageDto } from './dto/message.dto';
import {
  CMS_MESSAGES_SERVICE,
  type ICmsMessagesService,
} from './interfaces/messages.service.interface';

const P = PERMISSIONS.cmsMessages;

@ApiTags('cms')
@Controller('cms/messages')
export class CmsMessagesController {
  constructor(@Inject(CMS_MESSAGES_SERVICE) private readonly messages: ICmsMessagesService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'Messages from the site’s forms, newest first (new or read, or one page’s)',
  })
  @ApiPaginatedResponse(CmsMessageDto)
  list(@Query() q: CmsMessageFilterDto) {
    return this.messages.list(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A message' })
  @ApiOkResponse({ type: CmsMessageDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.messages.get(id);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Mark a message read, or new again' })
  @ApiOkResponse({ type: CmsMessageDto })
  @ApiNotFoundResponse()
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCmsMessageDto) {
    return this.messages.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a message' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.messages.remove(id);
  }
}
