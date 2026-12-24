import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, LookupQueryDto } from '@rawasi/nest-common';
// rawasi:feature organizations
import { OrganizationId } from '@rawasi/nest-organizations';
// rawasi:end organizations
import type { Locale } from '@rawasi/shared';
import { PERMISSIONS } from '../../common/permissions';
import { RequestLocale } from '../../common/request-locale';
import { AuditEntryDto, AuditQueryDto, AuditTypeOptionDto } from './dto/audit.dto';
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
    @RequestLocale() locale: Locale,
    @Query() q: AuditQueryDto,
  ) {
    return this.audit.list(
      q,
      locale,
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
    );
  }

  @Get('entity-types')
  @RequirePermissions(PERMISSIONS.audit.view)
  @ApiOperation({
    summary: 'The kinds of records in the log, for its filter: 15 per page, search, includeIds',
  })
  @ApiPaginatedResponse(AuditTypeOptionDto)
  entityTypes(
    // rawasi:feature organizations
    @OrganizationId() organizationId: string,
    // rawasi:end organizations
    @RequestLocale() locale: Locale,
    @Query() q: LookupQueryDto,
  ) {
    return this.audit.entityTypes(
      q,
      locale,
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
    );
  }
}
