import {
  Module,
  type DynamicModule,
  type InjectionToken,
  type ModuleMetadata,
  type OptionalFactoryDependency,
} from '@nestjs/common';
import { createApprovalsController, type ApprovalsPermissions } from './approvals.controller';
import { ApprovalsService } from './approvals.service';
import { DEFAULT_ROUTE_AUTH, type RouteAuth } from './auth';
import { APPROVALS_OPTIONS, type ApprovalsModuleOptions } from './options';

export interface ApprovalsRoutesOptions {
  /** Auth decorators for the routes (default: @rawasi/nest-auth). */
  auth?: RouteAuth;
  /** Permission keys (default `approvals:view`, `approvals:decide`; make `decide` people-only). */
  permissions?: Partial<ApprovalsPermissions>;
}

export interface ApprovalsModuleAsyncOptions extends ApprovalsRoutesOptions {
  imports?: ModuleMetadata['imports'];
  inject?: (InjectionToken | OptionalFactoryDependency)[];
  useFactory: (...args: never[]) => ApprovalsModuleOptions | Promise<ApprovalsModuleOptions>;
}

/**
 * Approvals, ready: `GET /approvals/inbox`, `GET /approvals?subjectType=&subjectId=`,
 * `GET /approvals/:id`, `POST /approvals/:id/decision`, `POST /approvals/:id/cancel`, and
 * `ApprovalsService.request(...)` for the project's services.
 */
@Module({})
export class ApprovalsModule {
  static forRoot(options: ApprovalsModuleOptions & ApprovalsRoutesOptions): DynamicModule {
    return ApprovalsModule.forRootAsync({ ...options, useFactory: () => options });
  }

  static forRootAsync(options: ApprovalsModuleAsyncOptions): DynamicModule {
    const permissions: ApprovalsPermissions = {
      view: 'approvals:view',
      decide: 'approvals:decide',
      ...options.permissions,
    };
    return {
      module: ApprovalsModule,
      imports: options.imports ?? [],
      controllers: [createApprovalsController(options.auth ?? DEFAULT_ROUTE_AUTH, permissions)],
      providers: [
        {
          provide: APPROVALS_OPTIONS,
          inject: options.inject ?? [],
          useFactory: options.useFactory,
        },
        ApprovalsService,
      ],
      exports: [ApprovalsService],
    };
  }
}
