import {
  applyDecorators,
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExtension, ApiSecurity } from '@nestjs/swagger';
import { isPermissionKey } from '@rawasi/shared';
import type { Principal, RequestWithPrincipal } from './principal';

export const PERMISSIONS_KEY = 'auth:permissions';
export const PERMISSION_MODE_KEY = 'auth:permission-mode';
export const PUBLIC_KEY = 'auth:public';
export const SKIP_PERMISSION_KEY = 'auth:skip-permission';
/** OpenAPI extension listing a route's permissions; MCP and API docs read it. */
export const OPENAPI_PERMISSIONS_EXTENSION = 'x-permissions';
/** OpenAPI extension marking a route only a person may call (never a tool, never a key). */
export const OPENAPI_PERSON_ONLY_EXTENSION = 'x-person-only';

function checkKeys(keys: string[]): void {
  const bad = keys.filter((k) => !isPermissionKey(k));
  if (keys.length === 0 || bad.length > 0) {
    throw new Error(`Permission keys must be resource:action: ${bad.join(', ') || '(none)'}`);
  }
}

/** The caller needs every one of these permissions. Documented on the route as `x-permissions`. */
export function RequirePermissions(...keys: string[]) {
  checkKeys(keys);
  return applyDecorators(
    SetMetadata(PERMISSIONS_KEY, keys),
    SetMetadata(PERMISSION_MODE_KEY, 'all'),
    ApiExtension(OPENAPI_PERMISSIONS_EXTENSION, { all: keys }),
    ApiBearerAuth('access-token'),
    ApiSecurity('api-key'),
  );
}

/** The caller needs at least one of these permissions. */
export function RequireAnyPermission(...keys: string[]) {
  checkKeys(keys);
  return applyDecorators(
    SetMetadata(PERMISSIONS_KEY, keys),
    SetMetadata(PERMISSION_MODE_KEY, 'any'),
    ApiExtension(OPENAPI_PERMISSIONS_EXTENSION, { any: keys }),
    ApiBearerAuth('access-token'),
    ApiSecurity('api-key'),
  );
}

/** Open without signing in (sign-in, public catalogue, health). Say why in a comment beside it. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/**
 * Signed in, no permission needed: a person's own routes (profile, own sessions, two-step setup).
 * API keys are refused unless `allowApiKeys` is set.
 */
export function SkipPermissionCheck(options: { allowApiKeys?: boolean } = {}) {
  const allowApiKeys = options.allowApiKeys ?? false;
  return applyDecorators(
    SetMetadata(SKIP_PERMISSION_KEY, { allowApiKeys }),
    ApiBearerAuth('access-token'),
    ...(allowApiKeys ? [] : [ApiExtension(OPENAPI_PERSON_ONLY_EXTENSION, true)]),
  );
}

/** The authenticated caller. */
export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Principal | undefined => {
    return ctx.switchToHttp().getRequest<RequestWithPrincipal>().user;
  },
);
