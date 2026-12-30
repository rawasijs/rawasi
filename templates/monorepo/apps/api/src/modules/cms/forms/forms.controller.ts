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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireAnyPermission, RequirePermissions } from '@rawasi/nest-auth';
import {
  ApiPaginatedResponse,
  SearchPaginationQueryDto,
  UuidLookupQueryDto,
} from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CmsFormDto,
  CmsFormLookupDto,
  CmsFormSummaryDto,
  CreateCmsFormDto,
  UpdateCmsFormDto,
} from './dto/form.dto';
import { CMS_FORMS_SERVICE, type ICmsFormsService } from './interfaces/forms.service.interface';

const P = PERMISSIONS.cmsForms;

@ApiTags('cms')
@Controller('cms/forms')
export class CmsFormsController {
  constructor(@Inject(CMS_FORMS_SERVICE) private readonly forms: ICmsFormsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The site’s forms by name, with how many messages each brought' })
  @ApiPaginatedResponse(CmsFormSummaryDto)
  list(@Query() q: SearchPaginationQueryDto) {
    return this.forms.list(q);
  }

  /** For whoever puts one on a page, or finds the messages it brought. */
  @Get('lookup')
  @RequireAnyPermission(
    P.view,
    PERMISSIONS.cmsPages.view,
    PERMISSIONS.cmsPosts.view,
    PERMISSIONS.cmsOptions.view,
    PERMISSIONS.cmsMessages.view,
  )
  @ApiOperation({ summary: 'Pick a form: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(CmsFormLookupDto)
  lookup(@Query() q: UuidLookupQueryDto) {
    return this.forms.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A form with its questions, and what shows it' })
  @ApiOkResponse({ type: CmsFormDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.forms.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Make a form; one question at least requires an email or a mobile' })
  @ApiCreatedResponse({ type: CmsFormDto })
  @ApiBadRequestResponse({ description: 'CMS_FORM_INVALID' })
  create(@Body() dto: CreateCmsFormDto) {
    return this.forms.create(dto);
  }

  @Post(':id/duplicate')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Copy a form' })
  @ApiCreatedResponse({ type: CmsFormDto })
  @ApiNotFoundResponse()
  duplicate(@Param('id', ParseUUIDPipe) id: string) {
    return this.forms.duplicate(id);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a form, wherever the site shows it, at once' })
  @ApiOkResponse({ type: CmsFormDto })
  @ApiBadRequestResponse({ description: 'CMS_FORM_INVALID' })
  @ApiNotFoundResponse()
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCmsFormDto) {
    return this.forms.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a form nothing shows; the messages it brought stay' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'CMS_IN_USE, what shows it in meta.uses' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.forms.remove(id);
  }
}
