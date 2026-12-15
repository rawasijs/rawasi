import type { Me, Session } from '@starter/api-types';

export type SessionStatus = 'unknown' | 'signed-in' | 'signed-out';

export interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  user: Me | null;
}

/**
 * Where the refresh token waits between visits: the browser's storage, the phone's keychain.
 * The access token never leaves memory.
 */
export interface TokenStore {
  read(): string | null;
  /** `null` forgets it. */
  write(token: string | null): void;
}

/** The signed-in person: who, and the short-lived token every request carries. */
export function createSession(store: TokenStore) {
  let state: SessionState = { status: 'unknown', accessToken: null, user: null };
  const listeners = new Set<() => void>();

  const set = (next: Partial<SessionState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };

  return {
    get: (): SessionState => state,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refreshToken: (): string | null => store.read(),
    start: (s: Session) => {
      store.write(s.refreshToken);
      set({ status: 'signed-in', accessToken: s.accessToken, user: s.user });
    },
    setUser: (user: Me) => {
      set({ user });
    },
    end: () => {
      store.write(null);
      set({ status: 'signed-out', accessToken: null, user: null });
    },
  };
}

export type SessionStore = ReturnType<typeof createSession>;
