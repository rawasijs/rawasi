import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
// rawasi:feature organizations
import { organizationOf } from '@rawasi/nest-organizations';
// rawasi:end organizations

/** The one seller of an app without organizations. */
export const DEFAULT_SELLER = 'default';

/**
 * Whose invoices a request works on: the seller's id, which is also its ZATCA unit's.
 * rawasi:feature organizations
 * The organization the request acts in (`x-organization-id`).
 * rawasi:end organizations
 */
export function sellerOf(_request?: unknown): string {
  // rawasi:feature organizations
  if (_request) return organizationOf(_request).id;
  // rawasi:end organizations
  return DEFAULT_SELLER;
}

/** The request's seller, as a route's parameter. */
export const SellerId = createParamDecorator((_: unknown, ctx: ExecutionContext): string =>
  sellerOf(ctx.switchToHttp().getRequest<unknown>()),
);
