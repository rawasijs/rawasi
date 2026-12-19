import {
  Module,
  type DynamicModule,
  type InjectionToken,
  type ModuleMetadata,
  type OptionalFactoryDependency,
} from '@nestjs/common';
import { DEFAULT_ROUTE_AUTH, type RouteAuth } from './auth';
import { WHATSAPP_OPTIONS, type WhatsAppModuleOptions } from './options';
import { createWhatsAppController, type WhatsAppPermissions } from './whatsapp.controller';
import { WhatsAppService } from './whatsapp.service';

export interface WhatsAppRoutesOptions {
  /** Auth decorators for the routes (default: @rawasi/nest-auth). */
  auth?: RouteAuth;
  /** Permission keys (default `whatsapp:view`, `whatsapp:send`). */
  permissions?: Partial<WhatsAppPermissions>;
  /**
   * The inbox routes (`/whatsapp/conversations…`). Default true; false keeps only the webhook, for
   * a project that serves its own inbox (one per organization, say) through `WhatsAppService`.
   */
  inbox?: boolean;
}

export interface WhatsAppModuleAsyncOptions extends WhatsAppRoutesOptions {
  imports?: ModuleMetadata['imports'];
  inject?: (InjectionToken | OptionalFactoryDependency)[];
  useFactory: (...args: never[]) => WhatsAppModuleOptions | Promise<WhatsAppModuleOptions>;
}

/**
 * WhatsApp, ready: `POST/GET /whatsapp/webhook`, `GET /whatsapp/conversations`,
 * `GET|POST /whatsapp/conversations/:contact/messages`, and `WhatsAppService` to inject.
 * Create the app with `{ rawBody: true }` so webhook signatures can be checked.
 */
@Module({})
export class WhatsAppModule {
  static forRoot(options: WhatsAppModuleOptions & WhatsAppRoutesOptions): DynamicModule {
    return WhatsAppModule.forRootAsync({ ...options, useFactory: () => options });
  }

  static forRootAsync(options: WhatsAppModuleAsyncOptions): DynamicModule {
    const permissions: WhatsAppPermissions = {
      view: 'whatsapp:view',
      send: 'whatsapp:send',
      ...options.permissions,
    };
    return {
      module: WhatsAppModule,
      imports: options.imports ?? [],
      controllers: [
        createWhatsAppController(options.auth ?? DEFAULT_ROUTE_AUTH, permissions, {
          inbox: options.inbox ?? true,
        }),
      ],
      providers: [
        { provide: WHATSAPP_OPTIONS, inject: options.inject ?? [], useFactory: options.useFactory },
        WhatsAppService,
      ],
      exports: [WhatsAppService],
    };
  }
}
