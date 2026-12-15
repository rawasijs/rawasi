import type { UserQuery } from '@starter/api-types';

/** The people list's views by status. */
export const USER_STATUSES = ['all', 'active', 'inactive'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** What each view asks the API for. */
export function userStatusQuery(status: UserStatus): Pick<UserQuery, 'isActive'> {
  if (status === 'all') return {};
  return { isActive: status === 'active' };
}

/** The view a URL value names; anything else is `all`. */
export const toUserStatus = (value: string | null | undefined): UserStatus =>
  USER_STATUSES.find((s) => s === value) ?? 'all';
