import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
// rawasi:feature organizations
import { OrganizationId } from '@rawasi/nest-organizations';
// rawasi:end organizations
import { PERMISSIONS } from '../../common/permissions';
import { AuditEntryDto, AuditQueryDto } from './dto/audit.dto';
import { AUDIT_SERVICE, type IAuditService } from './interfaces/audit.service.interface';

/**
 * The activity log: who changed what and when. Read only: entries are written by the services
 * and never changed.
 * rawasi:feature organizations
 * Each organization sees its own.
 * rawasi:end organizations
 */
@ApiTags('audit')
@Controller('audit')
export class AuditController {
  constructor(@Inject(AUDIT_SERVICE) private readonly audit: IAuditService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.audit.view)
  @ApiOperation({ summary: 'The activity log, newest first: by record, person or action' })
  @ApiPaginatedResponse(AuditEntryDto)
  list(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
    @Query() q: AuditQueryDto,
  ) {
    return this.audit.list(
      q,
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
    );
  }

  @Get('entity-types')
  @RequirePermissions(PERMISSIONS.audit.view)
  @ApiOperation({ summary: 'The kinds of records in the log, for its filter' })
  @ApiOkResponse({ type: [String] })
  entityTypes(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
  ) {
    return this.audit.entityTypes(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
    );
  }
}
