/** What an organization's plan allows: modules/billing provides it (without it, no limits). */
export const PLAN_LIMITS = Symbol('PLAN_LIMITS');

export interface PlanLimits {
  /** The plan's limit on `key` (`members`) for the organization; null when none applies. */
  limitOf(organizationId: string, key: string): Promise<number | null>;
}

/** The limits the app's plans set (`limits` in modules/billing/plans.ts). */
export const LIMITS = { members: 'members' } as const;
