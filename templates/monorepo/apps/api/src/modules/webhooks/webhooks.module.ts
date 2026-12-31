import { Global, Module } from '@nestjs/common';
import { WEBHOOKS } from './interfaces/webhooks.interface';
import { WEBHOOKS_REPOSITORY } from './interfaces/webhooks.repository.interface';
import { WEBHOOKS_SERVICE } from './interfaces/webhooks.service.interface';
import { SendWebhookHandler, TidyWebhooksHandler } from './jobs/webhooks.handlers';
import { WebhookSender } from './webhook-sender';
import { WebhooksController } from './webhooks.controller';
import { WebhooksRegistry } from './webhooks.registry';
import { WebhooksRepository } from './webhooks.repository';
import { WebhooksService } from './webhooks.service';

/**
 * Other systems told of what happens here, at addresses the team writes. Global: a module says what
 * happens to its records with `@Inject(WEBHOOKS)` (`interfaces/webhooks.interface.ts`), as
 * `pnpm rawasi make:module` writes into every new one.
 */
@Global()
@Module({
  controllers: [WebhooksController],
  providers: [
    WebhooksRegistry,
    WebhookSender,
    SendWebhookHandler,
    TidyWebhooksHandler,
    { provide: WEBHOOKS, useExisting: WebhooksRegistry },
    { provide: WEBHOOKS_REPOSITORY, useClass: WebhooksRepository },
    { provide: WEBHOOKS_SERVICE, useClass: WebhooksService },
  ],
  exports: [WEBHOOKS],
})
export class WebhooksModule {}
