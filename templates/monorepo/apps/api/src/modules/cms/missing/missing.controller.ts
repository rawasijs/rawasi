import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import { CmsMissingPathDto } from './dto/missing.dto';
import {
  CMS_MISSING_SERVICE,
  type ICmsMissingService,
} from './interfaces/missing.service.interface';

const P = PERMISSIONS.cmsRedirects;

@ApiTags('cms')
@Controller('cms/missing-paths')
export class CmsMissingController {
  constructor(@Inject(CMS_MISSING_SERVICE) private readonly paths: ICmsMissingService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Addresses visitors asked for and did not find, the most asked first' })
  @ApiPaginatedResponse(CmsMissingPathDto)
  list(@Query() q: SearchPaginationQueryDto) {
    return this.paths.list(q);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Take an address off the list (it comes back if asked for again)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.paths.remove(id);
  }
}
