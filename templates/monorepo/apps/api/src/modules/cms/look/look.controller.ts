import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsLookDto, UpdateCmsLookDto } from './dto/look.dto';
import { CMS_LOOK_SERVICE, type ICmsLookService } from './interfaces/look.service.interface';

@ApiTags('cms')
@Controller('cms/look')
export class CmsLookController {
  constructor(@Inject(CMS_LOOK_SERVICE) private readonly look: ICmsLookService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsSettings.view)
  @ApiOperation({ summary: 'The identity: logos, icon, colours, fonts, corners, header, footer' })
  @ApiOkResponse({ type: CmsLookDto })
  get() {
    return this.look.get();
  }

  @Put()
  @RequirePermissions(PERMISSIONS.cmsSettings.update)
  @ApiOperation({
    summary: 'Save the identity (all of it); the site and the admin wear it at once',
  })
  @ApiOkResponse({ type: CmsLookDto })
  @ApiBadRequestResponse({ description: 'NOT_FOUND or FILE_TYPE_NOT_ALLOWED on a picture' })
  update(@Body() dto: UpdateCmsLookDto) {
    return this.look.update(dto);
  }
}
