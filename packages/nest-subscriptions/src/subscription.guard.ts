import {
  HttpStatus,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '@rawasi/nest-common';
import { hasFeature } from '@rawasi/subscriptions';
import { SUBSCRIPTIONS_ERROR_CODES } from './options';
import { SubscriptionsService } from './subscriptions.service';

export const REQUIRES_SUBSCRIPTION = 'rawasi:requires-subscription';

/** The route needs a subscription the caller may use today; with `feature`, a plan that opens it. */
export const RequiresSubscription = (feature?: string) =>
  SetMetadata(REQUIRES_SUBSCRIPTION, { feature: feature ?? null });

/** The route needs a plan that opens `feature`: `@RequiresFeature('reports')`. */
export const RequiresFeature = (feature: string) => RequiresSubscription(feature);

/**
 * Checks `@RequiresSubscription` and `@RequiresFeature`: 402 `SUBSCRIPTION_REQUIRED` with no
 * subscription in use, 403 `PLAN_FEATURE_MISSING` when the plan does not open the feature. Register
 * it after the authentication and permission guards.
 */
@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needs = this.reflector.getAllAndOverride<{ feature: string | null } | undefined>(
      REQUIRES_SUBSCRIPTION,
      [context.getHandler(), context.getClass()],
    );
    if (!needs) return true;
    const request = context.switchToHttp().getRequest<{ user?: unknown }>();
    const subscriberId = await this.subscriptions.subscriberOf(request.user, request);
    const { allowed, plan } = await this.subscriptions.access(subscriberId);
    if (!allowed || !plan) {
      throw AppError.of(
        HttpStatus.PAYMENT_REQUIRED,
        SUBSCRIPTIONS_ERROR_CODES.SUBSCRIPTION_REQUIRED,
        'This needs a subscription',
      );
    }
    if (needs.feature && !hasFeature(plan, needs.feature)) {
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        SUBSCRIPTIONS_ERROR_CODES.PLAN_FEATURE_MISSING,
        'Your plan does not include this',
        { meta: { feature: needs.feature } },
      );
    }
    return true;
  }
}
