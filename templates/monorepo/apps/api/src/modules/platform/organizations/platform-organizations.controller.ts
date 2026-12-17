import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CreatePlatformOrganizationDto,
  FilterPlatformOrganizationDto,
  PlatformOrganizationDto,
  UpdatePlatformOrganizationDto,
} from './dto/platform-organization.dto';
import {
  PLATFORM_ORGANIZATIONS_SERVICE,
  type IPlatformOrganizationsService,
} from './interfaces/platform-organizations.service.interface';

/** Every organization, for the people who run the app. */
@ApiTags('platform')
@Controller('platform/organizations')
export class PlatformOrganizationsController {
  constructor(
    @Inject(PLATFORM_ORGANIZATIONS_SERVICE)
    private readonly organizations: IPlatformOrganizationsService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.organizations.view)
  @ApiOperation({
    summary: 'Every organization (search by name, CR or VAT number), the newest first',
  })
  @ApiPaginatedResponse(PlatformOrganizationDto)
  list(@Query() q: FilterPlatformOrganizationDto) {
    return this.organizations.list(q);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.organizations.view)
  @ApiOperation({ summary: 'An organization, with its owners' })
  @ApiOkResponse({ type: PlatformOrganizationDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizations.get(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.organizations.create)
  @ApiOperation({
    summary: 'Take on an organization: its first owner added, or invited by email',
  })
  @ApiCreatedResponse({ type: PlatformOrganizationDto })
  create(@CurrentPrincipal() me: Principal, @Body() dto: CreatePlatformOrganizationDto) {
    return this.organizations.create(me, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.organizations.update)
  @ApiOperation({ summary: 'Rename an organization, or suspend it (`isActive: false`) and back' })
  @ApiOkResponse({ type: PlatformOrganizationDto })
  @ApiNotFoundResponse()
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePlatformOrganizationDto) {
    return this.organizations.update(id, dto);
  }
}
