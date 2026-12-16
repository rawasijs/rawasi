import {
  Module,
  type DynamicModule,
  type InjectionToken,
  type ModuleMetadata,
  type OptionalFactoryDependency,
} from '@nestjs/common';
import { DEFAULT_ROUTE_AUTH, type RouteAuth } from './auth';
import { SUBSCRIPTIONS_OPTIONS, type SubscriptionsModuleOptions } from './options';
import { SubscriptionGuard } from './subscription.guard';
import {
  createSubscriptionsController,
  type SubscriptionsPermissions,
} from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

export interface SubscriptionsRoutesOptions {
  /** Auth decorators for the routes (default: @rawasi/nest-auth). */
  auth?: RouteAuth;
  /**
   * Permission keys (default `subscriptions:view`, `subscriptions:update`, `subscriptions:manage`).
   * Give `view` and `update` to everyone who pays; `manage` to the people who run the service.
   */
  permissions?: Partial<SubscriptionsPermissions>;
}

export interface SubscriptionsModuleAsyncOptions extends SubscriptionsRoutesOptions {
  imports?: ModuleMetadata['imports'];
  inject?: (InjectionToken | OptionalFactoryDependency)[];
  useFactory: (
    ...args: never[]
  ) => SubscriptionsModuleOptions | Promise<SubscriptionsModuleOptions>;
}

/**
 * Subscriptions, ready: `GET /subscriptions/plans`; my subscription (`GET|POST /subscriptions/mine`,
 * `/change`, `/cancel`, `/resume`, `DELETE /mine/card`), my invoices and paying them
 * (`/mine/invoices/:id/checkout`, `/confirm`); the gateway's `POST /subscriptions/webhook`; every
 * subscription and `/invoices/:id/resolve` for the people who run the service. Run
 * `SubscriptionsService.runDue()` once a day; guard routes with `@RequiresFeature`.
 * Create the app with `{ rawBody: true }`, for the webhook.
 */
@Module({})
export class SubscriptionsModule {
  static forRoot(options: SubscriptionsModuleOptions & SubscriptionsRoutesOptions): DynamicModule {
    return SubscriptionsModule.forRootAsync({ ...options, useFactory: () => options });
  }

  static forRootAsync(options: SubscriptionsModuleAsyncOptions): DynamicModule {
    const permissions: SubscriptionsPermissions = {
      view: 'subscriptions:view',
      update: 'subscriptions:update',
      manage: 'subscriptions:manage',
      ...options.permissions,
    };
    return {
      module: SubscriptionsModule,
      imports: options.imports ?? [],
      controllers: [createSubscriptionsController(options.auth ?? DEFAULT_ROUTE_AUTH, permissions)],
      providers: [
        {
          provide: SUBSCRIPTIONS_OPTIONS,
          inject: options.inject ?? [],
          useFactory: options.useFactory,
        },
        SubscriptionsService,
        SubscriptionGuard,
      ],
      exports: [SubscriptionsService, SubscriptionGuard],
    };
  }
}
