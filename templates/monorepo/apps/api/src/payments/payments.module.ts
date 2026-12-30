import { Global, Module } from '@nestjs/common';
import type { PaymentProvider } from '@rawasi/payments';
import { IntegrationSettings } from '../modules/integrations/integration-settings';
import { gatewayFor } from './gateway';

/** `PaymentGateways`: tests put a stand-in in its place. */
export const PAYMENT_GATEWAYS = Symbol('PAYMENT_GATEWAYS');

/**
 * The payment gateway (`PaymentProvider`, @rawasi/payments) set in the admin, else the server's
 * (`PAYMENT_DRIVER`). Asked for at each use, never kept: a key changed there is used at once.
 */
export interface PaymentGateways {
  current(): Promise<PaymentProvider>;
  /** Those used before it: payments started there are still asked about there. */
  earlier(): Promise<PaymentProvider[]>;
}

/** Payments, for subscriptions and anything else the app sells. */
@Global()
@Module({
  providers: [
    {
      provide: PAYMENT_GATEWAYS,
      inject: [IntegrationSettings],
      useFactory: (settings: IntegrationSettings): PaymentGateways => ({
        current: async () => gatewayFor(await settings.env('payments')),
        earlier: async () => (await settings.others('payments')).map(gatewayFor),
      }),
    },
  ],
  exports: [PAYMENT_GATEWAYS],
})
export class PaymentsModule {}
