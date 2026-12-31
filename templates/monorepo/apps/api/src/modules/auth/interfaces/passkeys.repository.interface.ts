export const PASSKEYS_REPOSITORY = Symbol('PASSKEYS_REPOSITORY');

export interface PasskeyRow {
  id: string;
  userId: string;
  name: string;
  credentialId: string;
  publicKey: string;
  counter: number;
  transports: string[];
  createdAt: Date;
  lastUsedAt: Date | null;
}
export interface PasskeyOwner {
  email: string;
  name: string;
  passwordHash: string;
}

export interface IPasskeysRepository {
  owner(userId: string): Promise<PasskeyOwner | null>;
  /** A person's, the newest first. */
  of(userId: string): Promise<PasskeyRow[]>;
  /** By the credential's hash, whose owner may still sign in. */
  byCredential(credentialHash: string): Promise<PasskeyRow | null>;
  /** Null when that very one is kept already. */
  add(
    row: Omit<PasskeyRow, 'id' | 'createdAt' | 'lastUsedAt'> & { credentialHash: string },
  ): Promise<PasskeyRow | null>;
  used(id: string, counter: number, at: Date): Promise<void>;
  /** False when it is not this person's. */
  remove(userId: string, id: string): Promise<boolean>;

  /** Kept until it is answered; those out of time are forgotten with it. */
  ask(
    row: { id: string; challenge: string; userId: string | null; expiresAt: Date },
    now: Date,
  ): Promise<void>;
  /** The challenge, taken: once, in time, by whoever it was made for. */
  answer(id: string, userId: string | null, now: Date): Promise<string | null>;
}
