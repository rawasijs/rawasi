import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
// rawasi:feature organizations
import { organizationOf } from '@rawasi/nest-organizations';
// rawasi:end organizations

/** The one place approvals are in, in an app without organizations. */
export const DEFAULT_SCOPE = 'default';

/**
 * Whose approvals a request works on.
 * rawasi:feature organizations
 * The organization's it acts in (`x-organization-id`).
 * rawasi:end organizations
 */
export function scopeOf(_request?: unknown): string {
  // rawasi:feature organizations
  if (_request) return organizationOf(_request).id;
  // rawasi:end organizations
  return DEFAULT_SCOPE;
}

/** The request's scope, as a route's parameter. */
export const Scope = createParamDecorator((_: unknown, ctx: ExecutionContext): string =>
  scopeOf(ctx.switchToHttp().getRequest<unknown>()),
);
