import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError, setActor } from '@rawasi/nest-common';
import { BASE_ERROR_CODES } from '@rawasi/shared';
import {
  PERMISSION_MODE_KEY,
  PERMISSIONS_KEY,
  PUBLIC_KEY,
  SKIP_PERMISSION_KEY,
} from './decorators';
import {
  ACCESS_CHECKER,
  ACCESS_TOKEN_VERIFIER,
  API_KEY_AUTHENTICATOR,
  API_KEY_PREFIX,
  DefaultAccessChecker,
  PEOPLE_ONLY_PERMISSIONS,
  type AccessChecker,
  type AccessTokenVerifier,
  type ApiKeyAuthenticator,
} from './ports';
import type { Principal, RequestWithPrincipal } from './principal';

const unauthenticated = () =>
  AppError.of(HttpStatus.UNAUTHORIZED, BASE_ERROR_CODES.UNAUTHENTICATED, 'Sign in to continue');

function header(req: RequestWithPrincipal, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Who is calling: `x-api-key: <key>`, `Authorization: Bearer <prefix>_…` (an API key) or
 * `Authorization: Bearer <jwt>`. Puts the principal on `request.user` and in the request
 * context. Routes marked `@Public()` pass without credentials.
 */
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ACCESS_TOKEN_VERIFIER) private readonly tokens: AccessTokenVerifier,
    @Optional() @Inject(API_KEY_AUTHENTICATOR) private readonly apiKeys?: ApiKeyAuthenticator,
    @Optional() @Inject(API_KEY_PREFIX) private readonly apiKeyPrefix?: string,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = await this.identify(req);
    if (!principal) throw unauthenticated();
    req.user = principal;
    setActor(
      principal.type === 'api-key'
        ? { type: 'api-key', id: principal.id, onBehalfOf: principal.userId }
        : { type: 'user', id: principal.userId },
    );
    return true;
  }

  private async identify(req: RequestWithPrincipal): Promise<Principal | null> {
    const apiKeyHeader = header(req, 'x-api-key');
    const auth = header(req, 'authorization');
    const bearer = auth?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
    const bearerIsKey = Boolean(
      bearer && this.apiKeyPrefix && bearer.startsWith(`${this.apiKeyPrefix}_`),
    );
    const rawKey = apiKeyHeader ?? (bearerIsKey ? bearer : undefined);
    if (rawKey) {
      if (!this.apiKeys) return null;
      const p = await this.apiKeys.authenticate(rawKey, req);
      return p?.type === 'api-key' ? p : null;
    }
    if (!bearer) return null;
    const p = await this.tokens.verify(bearer);
    return p?.type === 'user' ? p : null;
  }
}

/**
 * Fail-closed permissions: a route that names no permission, and is neither `@Public()` nor
 * `@SkipPermissionCheck()`, is refused for everyone. Runs after `AuthenticationGuard`.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new Logger(PermissionsGuard.name);
  private readonly checker: AccessChecker;
  private readonly peopleOnly: ReadonlySet<string>;

  constructor(
    private readonly reflector: Reflector,
    @Optional() @Inject(ACCESS_CHECKER) checker?: AccessChecker,
    @Optional() @Inject(PEOPLE_ONLY_PERMISSIONS) peopleOnly?: readonly string[],
  ) {
    this.checker = checker ?? new DefaultAccessChecker();
    this.peopleOnly = new Set(peopleOnly ?? []);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;
    if (!principal) throw unauthenticated();

    const skip = this.reflector.getAllAndOverride<{ allowApiKeys: boolean } | undefined>(
      SKIP_PERMISSION_KEY,
      targets,
    );
    if (skip) {
      if (principal.type === 'api-key' && !skip.allowApiKeys) throw this.apiKeyNotAllowed();
      return true;
    }

    const keys = this.reflector.getAllAndOverride<string[] | undefined>(PERMISSIONS_KEY, targets);
    if (!keys || keys.length === 0) {
      this.logger.error(
        `Route ${context.getClass().name}.${context.getHandler().name} names no permission; refused`,
      );
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        BASE_ERROR_CODES.FORBIDDEN,
        'You do not have permission to do this',
      );
    }
    if (principal.type === 'api-key' && keys.some((k) => this.peopleOnly.has(k)))
      throw this.apiKeyNotAllowed();

    const mode =
      this.reflector.getAllAndOverride<'all' | 'any'>(PERMISSION_MODE_KEY, targets) ?? 'all';
    if (!(await this.checker.check(principal, keys, mode, req))) {
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        BASE_ERROR_CODES.FORBIDDEN,
        'You do not have permission to do this',
        {
          meta: { [mode === 'all' ? 'required' : 'anyOf']: keys },
        },
      );
    }
    return true;
  }

  private apiKeyNotAllowed() {
    return AppError.of(
      HttpStatus.FORBIDDEN,
      BASE_ERROR_CODES.API_KEY_NOT_ALLOWED,
      'Only a signed-in person can do this, not an API key',
    );
  }
}
