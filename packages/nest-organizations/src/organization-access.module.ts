import {
  Global,
  Module,
  type DynamicModule,
  type InjectionToken,
  type ModuleMetadata,
  type OptionalFactoryDependency,
} from '@nestjs/common';
import { ACCESS_CHECKER } from '@rawasi/nest-auth';
import {
  OrganizationAccessChecker,
  ORGANIZATION_RESOLVER,
  ORGANIZATIONS_OPTIONS,
  type OrganizationResolver,
  type OrganizationsOptions,
} from './access';

export interface OrganizationsSetup extends OrganizationsOptions {
  /** Reads organizations and memberships: the project's repository. */
  resolver: OrganizationResolver;
}

export interface OrganizationAccessModuleAsyncOptions {
  imports?: ModuleMetadata['imports'];
  inject?: (InjectionToken | OptionalFactoryDependency)[];
  useFactory: (...args: never[]) => OrganizationsSetup | Promise<OrganizationsSetup>;
}

const SETUP = Symbol('ORGANIZATIONS_SETUP');

/**
 * Permissions in organizations for the whole app: provides `ACCESS_CHECKER` (global), which
 * `@rawasi/nest-auth`'s `PermissionsGuard` asks on every route. Import it once, in the app module.
 */
@Global()
@Module({})
export class OrganizationAccessModule {
  static forRoot(setup: OrganizationsSetup): DynamicModule {
    return OrganizationAccessModule.forRootAsync({ useFactory: () => setup });
  }

  static forRootAsync(options: OrganizationAccessModuleAsyncOptions): DynamicModule {
    return {
      module: OrganizationAccessModule,
      imports: options.imports ?? [],
      providers: [
        { provide: SETUP, inject: options.inject ?? [], useFactory: options.useFactory },
        {
          provide: ORGANIZATIONS_OPTIONS,
          inject: [SETUP],
          useFactory: ({ resolver: _resolver, ...rest }: OrganizationsSetup) => rest,
        },
        {
          provide: ORGANIZATION_RESOLVER,
          inject: [SETUP],
          useFactory: (setup: OrganizationsSetup) => setup.resolver,
        },
        OrganizationAccessChecker,
        { provide: ACCESS_CHECKER, useExisting: OrganizationAccessChecker },
      ],
      exports: [
        ACCESS_CHECKER,
        OrganizationAccessChecker,
        ORGANIZATIONS_OPTIONS,
        ORGANIZATION_RESOLVER,
      ],
    };
  }
}
