import { Module } from '@nestjs/common';
import { INTEGRATIONS_SERVICE } from './interfaces/integrations.service.interface';
import { checkMailHost, MAIL_HOST_CHECK } from './mail-host';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { IntegrationTester } from './integrations.tester';

/** Email and SMS set from the admin (`IntegrationSettings`, which the senders read) and tried there. */
@Module({
  controllers: [IntegrationsController],
  providers: [
    { provide: INTEGRATIONS_SERVICE, useClass: IntegrationsService },
    { provide: MAIL_HOST_CHECK, useValue: checkMailHost },
    IntegrationTester,
  ],
})
export class IntegrationsModule {}
