import type { Me, Session } from '@starter/api-types';

export type SessionStatus = 'unknown' | 'signed-in' | 'signed-out';

export interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  user: Me | null;
  /**
   * The organization the person acts in: every request carries it (`x-organization-id`). Null
   * for someone in none (one of the app's staff only, or someone every organization let go).
   */
  organizationId: string | null;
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

/** A store that keeps nothing past this run of the app. */
export function memoryStore(): TokenStore {
  let value: string | null = null;
  return {
    read: () => value,
    write: (v) => {
      value = v;
    },
  };
}

/**
 * The organization to act in: the one chosen last, while the person is still in it and it is not
 * suspended; else their first that is not; else the one chosen last, or the first (the API then
 * says it is suspended).
 */
export function organizationToActIn(user: Me, chosen: string | null): string | null {
  const open = user.organizations.filter((o) => o.isActive);
  const pick =
    open.find((o) => o.id === chosen) ??
    open[0] ??
    user.organizations.find((o) => o.id === chosen) ??
    user.organizations[0];
  return pick?.id ?? null;
}

/**
 * What the person may do where they act: their staff role's keys (its organization keys count in
 * every organization) and the keys of their role in that organization. The API checks again.
 */
export function permissionsIn(user: Me, organizationId: string | null): string[] {
  const there = user.organizations.find((o) => o.id === organizationId)?.permissions ?? [];
  return [...new Set([...user.permissions, ...there])];
}

/**
 * The signed-in person: who, the organization they act in, and the short-lived token every request
 * carries. `organizations` remembers the organization chosen last (default: for this run only).
 */
export function createSession(store: TokenStore, organizations: TokenStore = memoryStore()) {
  let state: SessionState = {
    status: 'unknown',
    accessToken: null,
    user: null,
    organizationId: null,
  };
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
      set({
        status: 'signed-in',
        accessToken: s.accessToken,
        user: s.user,
        organizationId: organizationToActIn(s.user, organizations.read()),
      });
    },
    setUser: (user: Me) => {
      set({ user, organizationId: organizationToActIn(user, organizations.read()) });
    },
    /**
     * Acts in another of the person's organizations from the next request on (what the apps read
     * in the last one is theirs to forget). An organization they are not in is ignored.
     */
    chooseOrganization: (id: string) => {
      if (!state.user?.organizations.some((o) => o.id === id)) return;
      organizations.write(id);
      set({ organizationId: id });
    },
    end: () => {
      store.write(null);
      set({ status: 'signed-out', accessToken: null, user: null, organizationId: null });
    },
  };
}

export type SessionStore = ReturnType<typeof createSession>;
