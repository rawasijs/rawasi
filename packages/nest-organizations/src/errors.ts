/** Error codes the package answers with; add them to the project's ERROR_CODES and its words. */
export const ORGANIZATION_ERROR_CODES = {
  /** The route works inside an organization: send its id in `x-organization-id` (400). */
  ORGANIZATION_REQUIRED: 'ORGANIZATION_REQUIRED',
  /** The caller is not a member of that organization, or there is none (403): pick another. */
  ORGANIZATION_NOT_MEMBER: 'ORGANIZATION_NOT_MEMBER',
  /** The people who run the app suspended the organization (403). */
  ORGANIZATION_SUSPENDED: 'ORGANIZATION_SUSPENDED',
  /** No organization has that id (404; only those who run the app are told). */
  ORGANIZATION_NOT_FOUND: 'ORGANIZATION_NOT_FOUND',
  /** An organization keeps at least one owner (409). */
  ORGANIZATION_LAST_OWNER: 'ORGANIZATION_LAST_OWNER',
  /** Only an owner makes, changes or removes an owner (403). */
  ORGANIZATION_OWNER_ONLY: 'ORGANIZATION_OWNER_ONLY',
  /** Nobody changes their own role or removes themselves; they leave instead (409). */
  ORGANIZATION_SELF_CHANGE: 'ORGANIZATION_SELF_CHANGE',
  /** The plan's limit of members is reached (`meta.limit`) (409). */
  ORGANIZATION_MEMBER_LIMIT: 'ORGANIZATION_MEMBER_LIMIT',
  /** The person is a member already (409). */
  ORGANIZATION_ALREADY_MEMBER: 'ORGANIZATION_ALREADY_MEMBER',
  /** The owners' role is never changed or deleted, the default role never deleted (409). */
  ORGANIZATION_ROLE_PROTECTED: 'ORGANIZATION_ROLE_PROTECTED',
  /** Members still hold the role (`meta.members`) (409). */
  ORGANIZATION_ROLE_IN_USE: 'ORGANIZATION_ROLE_IN_USE',
  /** Keys a role inside an organization cannot hold (`meta.keys`): unknown, or the platform's (400). */
  ORGANIZATION_ROLE_KEYS_INVALID: 'ORGANIZATION_ROLE_KEYS_INVALID',
  /** Giving keys one does not hold oneself (`meta.keys`): to a role, or a role to someone (403). */
  ORGANIZATION_KEYS_NOT_HELD: 'ORGANIZATION_KEYS_NOT_HELD',
} as const;

export type OrganizationErrorCode =
  (typeof ORGANIZATION_ERROR_CODES)[keyof typeof ORGANIZATION_ERROR_CODES];
