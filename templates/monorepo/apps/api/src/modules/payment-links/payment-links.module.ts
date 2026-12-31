import { Global, Module } from '@nestjs/common';
import { PAYMENT_LINKS } from './interfaces/payment-links.interface';
import { PAYMENT_LINKS_REPOSITORY } from './interfaces/payment-links.repository.interface';
import { PAYMENT_LINKS_SERVICE } from './interfaces/payment-links.service.interface';
import {
  CheckPaymentHandler,
  PaymentLinkMessages,
  PaymentLinkPaidHandler,
  PaymentPaidTwiceHandler,
  PaymentRefundedHandler,
  SendPaymentLinkHandler,
} from './jobs/payment-links.handlers';
import { PayController } from './pay.controller';
import { PaymentCheckoutService } from './payment-checkout.service';
import { PaymentGatewaysService, PROVIDER_FROM, providerFrom } from './payment-gateways.service';
import { PaymentLinksController } from './payment-links.controller';
import { PaymentLinksRegistry } from './payment-links.registry';
import { PaymentLinksRepository } from './payment-links.repository';
import { PaymentLinksService } from './payment-links.service';
import { PaymentRefundsService } from './payment-refunds.service';
import { TestGateway } from './test-gateway';

/**
 * Amounts asked of customers, each paid from a link: by its payer through a gateway, or written down
 * when it came another way. Global: a module asks for a record of its own with
 * `@Inject(PAYMENT_LINKS)` (`interfaces/payment-links.interface.ts`).
 */
@Global()
@Module({
  controllers: [PayController, PaymentLinksController],
  providers: [
    TestGateway,
    { provide: PROVIDER_FROM, inject: [TestGateway], useFactory: providerFrom },
    { provide: PAYMENT_LINKS_REPOSITORY, useClass: PaymentLinksRepository },
    PaymentGatewaysService,
    PaymentCheckoutService,
    PaymentRefundsService,
    PaymentLinksRegistry,
    PaymentLinkMessages,
    PaymentLinkPaidHandler,
    SendPaymentLinkHandler,
    CheckPaymentHandler,
    PaymentPaidTwiceHandler,
    PaymentRefundedHandler,
    { provide: PAYMENT_LINKS, useExisting: PaymentLinksRegistry },
    { provide: PAYMENT_LINKS_SERVICE, useClass: PaymentLinksService },
  ],
  exports: [PAYMENT_LINKS],
})
export class PaymentLinksModule {}
