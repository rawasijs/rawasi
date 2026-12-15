/**
 * Who is calling, as the authentication guard puts it on `request.user`.
 * An API key acts for the person who made it (`userId`) and never exceeds them.
 */
export interface Principal {
  type: 'user' | 'api-key';
  /** The user id, or the key id for an API key. */
  id: string;
  /** The person behind the call: the user, or the key's maker. */
  userId: string;
  /** Permission keys the default access checker reads. Projects with scoped access use their own checker. */
  permissions?: readonly string[];
  /** Platform admin: every permission. */
  isAdmin?: boolean;
  /** Anything else a project needs on the request (tenant, scopes, session id). */
  claims?: Record<string, unknown>;
}

export type RequestWithPrincipal = {
  user?: Principal;
  headers: Record<string, string | string[] | undefined>;
  params?: Record<string, string>;
};
