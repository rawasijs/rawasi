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
  Res,
  StreamableFile,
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
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
// rawasi:feature organizations
import { OrganizationId } from '@rawasi/nest-organizations';
// rawasi:end organizations
import { contentDisposition } from '@rawasi/storage';
import { PERMISSIONS } from '../../common/permissions';
import { AttachmentDto, AttachmentTargetDto } from './dto/attachment.dto';
import {
  ATTACHMENTS_SERVICE,
  type IAttachmentsService,
  type UploadedFileData,
} from './interfaces/attachments.service.interface';

const P = PERMISSIONS.attachments;

/** Files attached to the app's records: a record's list, upload, download, delete. */
@ApiTags('attachments')
@Controller('attachments')
export class AttachmentsController {
  constructor(@Inject(ATTACHMENTS_SERVICE) private readonly attachments: IAttachmentsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A record’s files, newest first' })
  @ApiOkResponse({ type: [AttachmentDto] })
  list(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
    @Query() target: AttachmentTargetDto,
  ) {
    return this.attachments.list(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      target,
    );
  }

  @Post()
  @RequirePermissions(P.create)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Attach a PDF or an image to a record, up to MEDIA_MAX_MB' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'entityType', 'entityId'],
      properties: {
        file: { type: 'string', format: 'binary' },
        entityType: { type: 'string', example: 'invoices' },
        entityId: { type: 'string' },
      },
    },
  })
  @ApiCreatedResponse({ type: AttachmentDto })
  @ApiBadRequestResponse({ description: 'FILE_TYPE_NOT_ALLOWED, or an unknown entityType' })
  @ApiPayloadTooLargeResponse({ description: 'FILE_TOO_LARGE' })
  @ApiConflictResponse({ description: 'ATTACHMENTS_TOO_MANY' })
  upload(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
    @CurrentPrincipal() me: Principal,
    @Body() target: AttachmentTargetDto,
    @UploadedFile() file: UploadedFileData | undefined,
  ) {
    return this.attachments.upload(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      me.userId,
      target,
      file,
    );
  }

  @Get(':id/file')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The file itself' })
  @ApiProduces('application/pdf', 'image/*')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse()
  async file(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: { setHeader(name: string, value: string): void },
  ): Promise<StreamableFile> {
    const file = await this.attachments.file(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      id,
    );
    // Never run as a page, whatever the bytes hold.
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(file.body, {
      type: file.mime,
      length: file.body.byteLength,
      disposition: contentDisposition(file.name, 'attachment'),
    });
  }

  @Delete(':id')
  @RequirePermissions(P.delete)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a file' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.attachments.remove(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      id,
    );
  }
}
