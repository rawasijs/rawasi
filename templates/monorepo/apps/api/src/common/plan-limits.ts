/**
 * What an organization's plan allows: the subscriptions provide it, when the app has them (without
 * them, no limits).
 */
export const PLAN_LIMITS = Symbol('PLAN_LIMITS');

export interface PlanLimits {
  /** The plan's limit on `key` (`members`) for the organization; null when none applies. */
  limitOf(organizationId: string, key: string): Promise<number | null>;
}

/** The limits the app's plans set (each plan's `limits`). */
export const LIMITS = { members: 'members' } as const;
