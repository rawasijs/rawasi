import { Global, Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditRepository } from './audit.repository';
import { AuditService } from './audit.service';
import { AuditTrail } from './audit.trail';
import { AUDIT } from './interfaces/audit-trail.interface';
import { AUDIT_REPOSITORY } from './interfaces/audit.repository.interface';
import { AUDIT_SERVICE } from './interfaces/audit.service.interface';

/**
 * The activity log. Global: any service records its changes with `@Inject(AUDIT)` without
 * importing this module (`pnpm rawasi make:module` writes that into every new module).
 */
@Global()
@Module({
  controllers: [AuditController],
  providers: [
    { provide: AUDIT, useClass: AuditTrail },
    { provide: AUDIT_REPOSITORY, useClass: AuditRepository },
    { provide: AUDIT_SERVICE, useClass: AuditService },
  ],
  exports: [AUDIT],
})
export class AuditModule {}
