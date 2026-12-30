import { Body, Controller, Get, Inject, Patch } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsWordDto, UpdateCmsWordsDto } from './dto/words.dto';
import { CMS_WORDS_SERVICE, type ICmsWordsService } from './interfaces/words.service.interface';

@ApiTags('cms')
@Controller('cms/words')
export class CmsWordsController {
  constructor(@Inject(CMS_WORDS_SERVICE) private readonly words: ICmsWordsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cmsWords.view)
  @ApiOperation({ summary: 'The words of the site’s own that were changed, in both languages' })
  @ApiOkResponse({ type: [CmsWordDto] })
  list() {
    return this.words.list();
  }

  @Patch()
  @RequirePermissions(PERMISSIONS.cmsWords.update)
  @ApiOperation({ summary: 'Change some of the site’s own words, or put them back' })
  @ApiOkResponse({ type: [CmsWordDto] })
  update(@Body() dto: UpdateCmsWordsDto) {
    return this.words.update(dto);
  }
}
