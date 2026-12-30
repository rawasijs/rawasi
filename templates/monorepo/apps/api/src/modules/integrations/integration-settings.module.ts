import { Global, Module } from '@nestjs/common';
import { INTEGRATIONS_REPOSITORY } from './interfaces/integrations.repository.interface';
import { IntegrationSettings } from './integration-settings';
import { IntegrationsRepository } from './integrations.repository';

/** What the senders and the payment gateway ask before each use (`IntegrationSettings`), everywhere. */
@Global()
@Module({
  providers: [
    { provide: INTEGRATIONS_REPOSITORY, useClass: IntegrationsRepository },
    IntegrationSettings,
  ],
  exports: [IntegrationSettings, INTEGRATIONS_REPOSITORY],
})
export class IntegrationSettingsModule {}
