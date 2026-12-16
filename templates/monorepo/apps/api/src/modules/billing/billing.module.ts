import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { SubscriptionGuard, SubscriptionsModule } from '@rawasi/nest-subscriptions';
import type { PaymentProvider } from '@rawasi/payments';
import { CLOCK, type Clock } from '../../common/clock';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../database/prisma.service';
import { PAYMENT_GATEWAY } from '../../payments/payments.module';
import { USERS_SERVICE, type IUsersService } from '../users/interfaces/users.service.interface';
import { UsersModule } from '../users/users.module';
import { BillingRepository } from './billing.repository';
import { RunRenewalsHandler } from './jobs/run-renewals.handler';
import { SendInvoiceDueHandler } from './jobs/send-invoice-due.handler';
import { SEND_INVOICE_DUE } from './jobs/send-invoice-due.job';
import { PLANS } from './plans';

/**
 * Plans and subscriptions (@rawasi/nest-subscriptions): `/subscriptions/plans`, my subscription
 * and its invoices, paid on the gateway's page (PAYMENT_DRIVER), the gateway's webhook, renewals
 * charged to the kept card by the daily `run-renewals` job. Who pays is the signed-in person; to
 * bill an organization instead, pass `subscriberOf: (user) => <its id>`. An invoice paid is the
 * place to issue its tax invoice (`onInvoicePaid`, with @rawasi/invoicing and @rawasi/zatca).
 */
@Module({
  imports: [
    UsersModule,
    SubscriptionsModule.forRootAsync({
      imports: [UsersModule],
      inject: [PrismaService, PAYMENT_GATEWAY, USERS_SERVICE, JOB_QUEUE, ENV, CLOCK],
      useFactory: (
        prisma: PrismaService,
        gateway: PaymentProvider,
        users: IUsersService,
        jobs: JobQueue,
        env: Env,
        now: Clock,
      ) => ({
        store: new BillingRepository(prisma),
        plans: PLANS,
        provider: () => gateway,
        // What the gateway asks of the payer (Tap: a name, and an email or a mobile).
        payerOf: async (userId: string) => {
          const person = await users.get(userId).catch(() => null);
          if (!person) return undefined;
          return {
            givenName: person.name,
            email: person.email,
            ...(person.mobile ? { phone: person.mobile } : {}),
          };
        },
        // The page the payer comes back to: it asks the API what became of the payment.
        returnUrl: (invoice) => `${env.APP_URL}/subscription?invoice=${invoice.id}`,
        ...(env.API_URL ? { webhookUrl: `${env.API_URL}/api/v1/subscriptions/webhook` } : {}),
        onInvoiceDue: async ({ invoice }) => {
          await jobs.enqueue(SEND_INVOICE_DUE, { invoiceId: invoice.id });
        },
        now,
      }),
    }),
  ],
  providers: [
    BillingRepository,
    RunRenewalsHandler,
    SendInvoiceDueHandler,
    // After the sign-in and permission guards: `@RequiresSubscription()`, `@RequiresFeature()`.
    { provide: APP_GUARD, useClass: SubscriptionGuard },
  ],
})
export class BillingModule {}
