import { Global, Module } from '@nestjs/common';
import { ENV } from '../config/env';
import { gatewayFor } from './gateway';

/** The payment gateway (`PaymentProvider`, @rawasi/payments) from PAYMENT_DRIVER: tests put a stand-in in its place. */
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

/** Payments, for subscriptions and anything else the app sells. */
@Global()
@Module({
  providers: [{ provide: PAYMENT_GATEWAY, inject: [ENV], useFactory: gatewayFor }],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentsModule {}
