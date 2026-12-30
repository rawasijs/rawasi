import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { organizationOf } from '@rawasi/nest-organizations';
import {
  SubscriptionGuard,
  SubscriptionsModule,
  SubscriptionsService,
} from '@rawasi/nest-subscriptions';
import { limitOf } from '@rawasi/subscriptions';
import { CLOCK, type Clock } from '../../common/clock';
import { PLAN_LIMITS, type PlanLimits } from '../../common/plan-limits';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../database/prisma.service';
import { PAYMENT_GATEWAYS, type PaymentGateways } from '../../payments/payments.module';
import {
  ORGANIZATIONS_SERVICE,
  type IOrganizationsService,
} from '../organizations/interfaces/organizations.service.interface';
import { OrganizationsModule } from '../organizations/organizations.module';
import { BillingRepository } from './billing.repository';
import { RunRenewalsHandler } from './jobs/run-renewals.handler';
import { SendInvoiceDueHandler } from './jobs/send-invoice-due.handler';
import { SEND_INVOICE_DUE } from './jobs/send-invoice-due.job';
import { PLANS } from './plans';

/**
 * Plans and subscriptions (@rawasi/nest-subscriptions): `/subscriptions/plans`, the
 * organization's subscription and its invoices, paid on the gateway's page (set in the admin, else PAYMENT_DRIVER), the
 * gateway's webhook, renewals charged to the kept card by the daily `run-renewals` job. Who pays
 * is the organization the request acts in. An invoice paid is the place to issue its tax invoice
 * (`onInvoicePaid`, with @rawasi/invoicing and @rawasi/zatca). `PLAN_LIMITS` (global) tells the
 * rest of the app what an organization's plan allows (its members).
 */
@Global()
@Module({
  imports: [
    OrganizationsModule,
    SubscriptionsModule.forRootAsync({
      imports: [OrganizationsModule],
      inject: [PrismaService, PAYMENT_GATEWAYS, ORGANIZATIONS_SERVICE, JOB_QUEUE, ENV, CLOCK],
      useFactory: (
        prisma: PrismaService,
        gateways: PaymentGateways,
        organizations: IOrganizationsService,
        jobs: JobQueue,
        env: Env,
        now: Clock,
      ) => ({
        store: new BillingRepository(prisma),
        plans: PLANS,
        provider: () => gateways.current(),
        earlierProviders: () => gateways.earlier(),
        // The organization the request acts in pays (`subscriptions:*` are organization keys).
        subscriberOf: (_user: unknown, request: unknown) => organizationOf(request).id,
        // What the gateway asks of the payer (Tap: a name, and an email or a mobile).
        payerOf: (organizationId: string) => organizations.payer(organizationId),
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
    {
      provide: PLAN_LIMITS,
      inject: [SubscriptionsService],
      useFactory: (subscriptions: SubscriptionsService): PlanLimits => ({
        // The plan of a subscription in use; none (no subscription, or ended): no limit.
        limitOf: async (organizationId, key) => {
          const { allowed, plan } = await subscriptions.access(organizationId);
          return allowed && plan ? limitOf(plan, key) : null;
        },
      }),
    },
  ],
  exports: [PLAN_LIMITS],
})
export class BillingModule {}
