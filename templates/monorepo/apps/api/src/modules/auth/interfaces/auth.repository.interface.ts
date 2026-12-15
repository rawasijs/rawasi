import type { RefreshTokenStore } from '@rawasi/nest-auth';

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

export interface LoginCandidate {
  id: string;
  passwordHash: string;
  isActive: boolean;
}

/** Who a valid token belongs to, with today's permissions (read on every request). */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  locale: string;
  isAdmin: boolean;
  role: { id: string; name: string } | null;
  permissions: string[];
}

export interface IAuthRepository extends RefreshTokenStore {
  findForLogin(email: string): Promise<LoginCandidate | null>;
  /** Null when the user is gone or deactivated. */
  findSessionUser(userId: string): Promise<SessionUser | null>;
  recordLogin(userId: string, at: Date, newPasswordHash?: string): Promise<void>;
}
