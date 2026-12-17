import type { RefreshTokenStore } from '@rawasi/nest-auth';
import type { Db } from '../../../database/prisma.service';

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

export interface LoginCandidate {
  id: string;
  passwordHash: string;
  isActive: boolean;
  /** Two-step sign-in is on: a code is needed after the password. */
  twoFactor: boolean;
}

/** Who a valid token belongs to, with today's permissions (read on every request). */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  mobile: string | null;
  locale: string;
  isAdmin: boolean;
  twoFactor: boolean;
  /** Their role among the app's staff; null for everyone else. */
  staffRole: { id: string; name: string } | null;
  /** The staff role's keys. */
  permissions: string[];
}
// rawasi:feature organizations

/** One of a person's organizations, with their role there. */
export interface MembershipRow {
  organization: { id: string; name: string; isActive: boolean };
  role: { id: string; name: string; isOwner: boolean; permissions: string[] };
}
// rawasi:end organizations

/** A new account, made by signing up. */
export interface NewAccount {
  email: string;
  name: string;
  passwordHash: string;
  locale: string;
  mobile: string | null;
}

/** A signed-in device, as its owner sees it. */
export interface SessionRow {
  id: string;
  device: string | null;
  createdAt: Date;
  lastUsedAt: Date;
}

export interface NewSession {
  /** The refresh tokens' family. */
  id: string;
  userId: string;
  device: string | null;
  createdAt: Date;
  expiresAt: Date;
}

/** Where a person's reset code may go, and in which language. */
export interface Contact {
  id: string;
  email: string;
  mobile: string | null;
  locale: string;
}

/** Two-step sign-in, as stored: the secret sealed. */
export interface TwoFactorState {
  email: string;
  sealedSecret: string | null;
  enabledAt: Date | null;
  lastStep: number | null;
}

/**
 * Everything sign-in keeps: people's passwords and two-step sign-in, recovery codes, sessions and
 * their refresh tokens (@rawasi/nest-auth's refresh token store). One-time codes have their own
 * repository (`OTP_REPOSITORY`).
 */
export interface IAuthRepository extends RefreshTokenStore {
  findForLogin(email: string): Promise<LoginCandidate | null>;
  /** Null when the user is gone or deactivated, or (with `sessionId`) that session has ended. */
  findSessionUser(userId: string, sessionId?: string): Promise<SessionUser | null>;
  recordLogin(userId: string, at: Date, newPasswordHash?: string): Promise<void>;
  // rawasi:feature organizations
  /** The organizations a person belongs to, by name. */
  findMemberships(userId: string): Promise<MembershipRow[]>;
  // rawasi:end organizations
  emailTaken(email: string): Promise<boolean>;
  mobileTaken(mobile: string): Promise<boolean>;
  createAccount(data: NewAccount, db?: Db): Promise<{ id: string }>;

  createSession(session: NewSession): Promise<void>;
  /** A refresh: the session was used and lasts longer. False when it has ended. */
  touchSession(id: string, at: Date, expiresAt: Date): Promise<boolean>;
  /** A person's sessions that have not ended, last used first. */
  findSessions(
    userId: string,
    now: Date,
    page: { skip: number; take: number },
  ): Promise<{ rows: SessionRow[]; total: number }>;
  /** True when it is this person's and has not ended. */
  ownsSession(userId: string, sessionId: string, now: Date): Promise<boolean>;
  /** Ends every session of this person (and its refresh tokens) but `keepId`. */
  endSessions(userId: string, at: Date, keepId?: string | null, db?: Db): Promise<void>;

  /** An active person by email or mobile (a password reset). */
  findContact(by: { email: string } | { mobile: string } | { id: string }): Promise<Contact | null>;
  /** The active person's password hash. */
  findPasswordHash(userId: string): Promise<string | null>;
  setPassword(userId: string, passwordHash: string, db?: Db): Promise<void>;

  findTwoFactor(userId: string): Promise<TwoFactorState | null>;
  /** The secret being set up (two-step sign-in stays off until a code proves it). */
  saveTotpSecret(userId: string, sealedSecret: string): Promise<void>;
  enableTwoFactor(userId: string, at: Date, step: number, db?: Db): Promise<void>;
  disableTwoFactor(userId: string, db?: Db): Promise<void>;
  /** Records the step of an accepted code; false when an equal or later one was used (a replay, or a race). */
  useTotpStep(userId: string, step: number): Promise<boolean>;
  replaceRecoveryCodes(userId: string, codeHashes: string[], db?: Db): Promise<void>;
  /** Spends a recovery code; false when it is wrong or used. */
  useRecoveryCode(userId: string, codeHash: string, at: Date): Promise<boolean>;
}
