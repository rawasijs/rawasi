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
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CmsMediaDto,
  CmsMediaFilterDto,
  CmsMediaUseDto,
  UpdateCmsMediaDto,
  UploadCmsMediaDto,
} from './dto/media.dto';
import {
  CMS_MEDIA_SERVICE,
  type ICmsMediaService,
  type UploadedFileData,
} from './interfaces/media.service.interface';

const P = PERMISSIONS.cmsMedia;

@ApiTags('cms')
@Controller('cms/media')
export class CmsMediaController {
  constructor(@Inject(CMS_MEDIA_SERVICE) private readonly media: ICmsMediaService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The media library, newest first (search, images, films or documents)' })
  @ApiPaginatedResponse(CmsMediaDto)
  list(@Query() q: CmsMediaFilterDto) {
    return this.media.list(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A file in the media library' })
  @ApiOkResponse({ type: CmsMediaDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.get(id);
  }

  @Get(':id/uses')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What shows a file: the identity, films, pages and posts' })
  @ApiPaginatedResponse(CmsMediaUseDto)
  @ApiNotFoundResponse()
  uses(@Param('id', ParseUUIDPipe) id: string, @Query() q: PaginationQueryDto) {
    return this.media.uses(id, q);
  }

  @Post()
  @RequirePermissions(P.create)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Upload an image or a PDF (up to MEDIA_MAX_MB), or a film (MP4, WebM; FILM_MAX_MB)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        alt: { type: 'string', maxLength: 300 },
        name: { type: 'string', maxLength: 200 },
        posterId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiCreatedResponse({ type: CmsMediaDto })
  @ApiBadRequestResponse({ description: 'FILE_TYPE_NOT_ALLOWED' })
  @ApiPayloadTooLargeResponse({ description: 'FILE_TOO_LARGE' })
  upload(@UploadedFile() file: UploadedFileData | undefined, @Body() dto: UploadCmsMediaDto) {
    return this.media.upload(file, dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a file’s alt text or name' })
  @ApiOkResponse({ type: CmsMediaDto })
  @ApiNotFoundResponse()
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCmsMediaDto) {
    return this.media.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a file the site no longer shows' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_MEDIA_IN_USE' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.remove(id);
  }
}
