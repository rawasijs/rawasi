import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
// rawasi:feature organizations
import { organizationOf } from '@rawasi/nest-organizations';
// rawasi:end organizations
import { PEOPLE_ONLY, PERMISSION_KEYS } from '../../common/permissions';
// rawasi:feature organizations
import { ORGANIZATION_KEYS, PLATFORM_KEYS } from '../../common/permissions';
// rawasi:end organizations

/** Where the programs of the app's own staff work: by what their staff role holds. */
export const STAFF_SCOPE = 'staff';

/**
 * Where the connections a request is about work: the staff's.
 * rawasi:feature organizations
 * Or the organization the request acts in (`x-organization-id`), on a route that acts in one.
 * rawasi:end organizations
 */
export function scopeOf(_request?: unknown): string {
  // rawasi:feature organizations
  if (_request) return organizationOf(_request).id;
  // rawasi:end organizations
  return STAFF_SCOPE;
}

/** The request's scope, as a route's parameter. */
export const Scope = createParamDecorator((_: unknown, ctx: ExecutionContext): string =>
  scopeOf(ctx.switchToHttp().getRequest<unknown>()),
);

const givable = (keys: readonly string[]) => keys.filter((k) => !PEOPLE_ONLY.includes(k));
const STAFF_GIVABLE = givable(PERMISSION_KEYS);
// rawasi:feature organizations
const PLATFORM_GIVABLE = givable(PLATFORM_KEYS);
const ORGANIZATION_GIVABLE = givable(ORGANIZATION_KEYS);
// rawasi:end organizations

/** Every key a program there may ever be given: none that only a person may hold. */
export function givableKeys(_scopeId: string): readonly string[] {
  // rawasi:feature organizations
  if (_scopeId) return _scopeId === STAFF_SCOPE ? PLATFORM_GIVABLE : ORGANIZATION_GIVABLE;
  // rawasi:end organizations
  return STAFF_GIVABLE;
}
