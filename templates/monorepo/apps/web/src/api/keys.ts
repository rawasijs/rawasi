/* TanStack Query keys: a change invalidates the lists it shows up in. */
export const keys = {
  users: ['users'] as const,
  roles: ['roles'] as const,
  permissions: ['roles', 'permissions'] as const,
  invitations: ['invitations'] as const,
  sessions: ['sessions'] as const,
  subscription: ['subscription'] as const,
  plans: ['subscription', 'plans'] as const,
  subscriptionInvoices: ['subscription', 'invoices'] as const,
  // rawasi:keys — `pnpm rawasi make:page` adds each page's key above this line
};
