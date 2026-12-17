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
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentPrincipal,
  RequirePermissions,
  SkipPermissionCheck,
  type Principal,
} from '@rawasi/nest-auth';
import { OrganizationId } from '@rawasi/nest-organizations';
import { PERMISSIONS } from '../../common/permissions';
import {
  CreateOrganizationDto,
  MyOrganizationDto,
  OrganizationResponseDto,
  UpdateOrganizationDto,
} from './dto/organization.dto';
import {
  ORGANIZATIONS_SERVICE,
  type IOrganizationsService,
} from './interfaces/organizations.service.interface';

/** The organization a request acts in (`x-organization-id`). */
@ApiTags('organization')
@Controller('organization')
export class OrganizationController {
  constructor(
    @Inject(ORGANIZATIONS_SERVICE) private readonly organizations: IOrganizationsService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.organization.view)
  @ApiOperation({ summary: 'This organization’s details' })
  @ApiOkResponse({ type: OrganizationResponseDto })
  get(@OrganizationId() organizationId: string) {
    return this.organizations.get(organizationId);
  }

  @Patch()
  @RequirePermissions(PERMISSIONS.organization.update)
  @ApiOperation({ summary: 'Change this organization’s name, language, CR or VAT number' })
  @ApiOkResponse({ type: OrganizationResponseDto })
  update(@OrganizationId() organizationId: string, @Body() dto: UpdateOrganizationDto) {
    return this.organizations.update(organizationId, dto);
  }
}

/** A person's own organizations: making one, leaving one. */
@ApiTags('organization')
@Controller('organizations')
export class MyOrganizationsController {
  constructor(
    @Inject(ORGANIZATIONS_SERVICE) private readonly organizations: IOrganizationsService,
  ) {}

  @Post()
  @SkipPermissionCheck() // a person's own: they become its owner
  @ApiOperation({ summary: 'Make an organization of my own (only while sign-up is open)' })
  @ApiCreatedResponse({ type: MyOrganizationDto })
  @ApiForbiddenResponse({ description: 'SIGN_UP_CLOSED' })
  create(@CurrentPrincipal() me: Principal, @Body() dto: CreateOrganizationDto) {
    return this.organizations.createMine(me.userId, dto);
  }

  @Delete(':id/membership')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipPermissionCheck() // a person's own membership
  @ApiOperation({ summary: 'Leave an organization' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'ORGANIZATION_NOT_MEMBER' })
  @ApiConflictResponse({ description: 'ORGANIZATION_LAST_OWNER: make another owner first' })
  leave(@CurrentPrincipal() me: Principal, @Param('id', ParseUUIDPipe) id: string) {
    return this.organizations.leave(me.userId, id);
  }
}
