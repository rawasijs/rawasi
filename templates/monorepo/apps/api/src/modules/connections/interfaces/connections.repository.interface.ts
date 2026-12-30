import type { RefreshTokenStore } from '@rawasi/nest-auth';
import type { Connection, ConnectionCall, OauthCode } from '../../../generated/prisma';
import type { Db } from '../../../database/prisma.service';

export const CONNECTIONS_REPOSITORY = Symbol('CONNECTIONS_REPOSITORY');

/** What a person may do in a scope today, of what may be given to a program: what bounds theirs. */
export interface Holder {
  /** What they hold it by: a connection made by another (a membership since ended) is no longer theirs. */
  heldBy: string;
  permissions: string[];
}

export type ConnectionKind = 'key' | 'oauth';
export type ConnectionRow = Omit<Connection, 'permissions' | 'kind'> & {
  kind: ConnectionKind;
  permissions: string[];
  user: { id: string; name: string; isActive: boolean };
};

export interface NewConnection {
  scopeId: string;
  heldBy: string;
  userId: string;
  name: string;
  kind: ConnectionKind;
  clientId?: string;
  permissions: string[];
  hint?: string;
  expiresAt?: Date | null;
}
export interface NewToken {
  connectionId: string;
  kind: 'key' | 'access';
  tokenHash: string;
  expiresAt: Date | null;
}

export interface ClientRow {
  id: string;
  name: string;
  redirectUris: string[];
  secretHash: string | null;
  createdAt: Date;
}
export interface NewCode {
  codeHash: string;
  clientId: string;
  userId: string;
  scopeId: string;
  heldBy: string;
  permissions: string[];
  redirectUri: string;
  codeChallenge?: string;
  expiresAt: Date;
}
export type CodeRow = Omit<OauthCode, 'permissions'> & {
  permissions: string[];
  client: ClientRow;
};

export type NewCall = Omit<ConnectionCall, 'id'>;
export type CallRow = ConnectionCall & { connection: { id: string; name: string } };

/** What is too old to keep, each since when. */
export interface Before {
  now: Date;
  unusedClients: Date;
  unusedSecretClients: Date;
  calls: Date;
}

/** Connections, their tokens, and the apps that ask for them; the store of refresh tokens too. */
export interface IConnectionsRepository extends RefreshTokenStore {
  /**
   * What a person may give their programs there today; null for someone who may no longer act there
   * (their account stopped, no longer a member, the organization suspended).
   */
  holder(userId: string, scopeId: string): Promise<Holder | null>;
  /** Of these, those whose person may still act where they work (`holder` is asked at each call). */
  working(rows: readonly ConnectionRow[]): Promise<Set<string>>;

  /** The ones still on, the newest first. */
  findPage(
    q: { scopeId: string; search?: string; skip: number; take: number },
    now: Date,
  ): Promise<{ rows: ConnectionRow[]; total: number }>;
  /** The same for a picker, those named by their ids first, ended or not. */
  lookup(
    q: { scopeId: string; search?: string; skip: number; take: number; ids: string[] },
    now: Date,
  ): Promise<{ rows: { id: string; name: string }[]; total: number }>;
  /** One still on; in this scope, when one is given. */
  find(id: string, now: Date, scopeId?: string): Promise<ConnectionRow | null>;
  create(data: NewConnection, db?: Db): Promise<ConnectionRow>;
  update(
    id: string,
    data: { name?: string; permissions?: string[]; expiresAt?: Date },
  ): Promise<ConnectionRow>;
  /** Ends it: its tokens go, its row stays. */
  end(id: string, at: Date): Promise<void>;
  /** The same app connected again by the same person in the same place: the earlier ones end. */
  endOthers(connection: ConnectionRow, at: Date, db?: Db): Promise<void>;

  addToken(token: NewToken, db?: Db): Promise<void>;
  /** The live connection of a `key` or `access` token. */
  findByToken(tokenHash: string, now: Date): Promise<ConnectionRow | null>;
  touch(id: string, at: Date, notSince: Date): Promise<void>;

  createClient(data: {
    name: string;
    redirectUris: string[];
    secretHash?: string;
  }): Promise<ClientRow>;
  findClient(id: string): Promise<ClientRow | null>;
  createCode(data: NewCode): Promise<void>;
  findCode(codeHash: string): Promise<CodeRow | null>;
  /** Marks a code used, if it is not yet; whether this call did it. */
  useCode(id: string, at: Date, db?: Db): Promise<boolean>;
  codeBecame(id: string, connectionId: string, db?: Db): Promise<void>;

  addCall(call: NewCall): Promise<void>;
  /** What the programs asked for, the last first. */
  findCalls(q: {
    scopeId: string;
    connectionId?: string;
    changes?: boolean;
    skip: number;
    take: number;
  }): Promise<{ rows: CallRow[]; total: number }>;

  /** What is spent, too old or never came to anything. How many rows went. */
  tidy(before: Before): Promise<number>;
}
