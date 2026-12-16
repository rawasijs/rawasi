import { Public, RequirePermissions } from '@rawasi/nest-auth';

type RouteDecorator = MethodDecorator & ClassDecorator;

/**
 * How the module's routes are protected. Defaults to @rawasi/nest-auth; a project with its own
 * guards passes its own decorators (a project with its own `Public` and `RequirePermissions`).
 */
export interface RouteAuth {
  public: () => RouteDecorator;
  require: (...keys: string[]) => RouteDecorator;
}

export const DEFAULT_ROUTE_AUTH: RouteAuth = {
  public: () => Public(),
  require: (...keys) => RequirePermissions(...keys),
};
