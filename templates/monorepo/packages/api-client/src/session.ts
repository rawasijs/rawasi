import type { Me, Session } from '@starter/api-types';

export type SessionStatus = 'unknown' | 'signed-in' | 'signed-out';

export interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  user: Me | null;
  // rawasi:feature organizations
  /**
   * The organization the person acts in: every request carries it (`x-organization-id`). Null
   * for someone in none (one of the app's staff only, or someone every organization let go).
   */
  organizationId: string | null;
  // rawasi:end organizations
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

// rawasi:feature organizations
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

// rawasi:end organizations

/**
 * What the person may do: their staff role's keys (with organizations, and the keys of their role
 * in the one they act in; a staff role's organization keys count in every one). The API checks
 * again.
 */
export function permissionsIn(state: SessionState): string[] {
  const held = new Set(state.user?.permissions ?? []);
  // rawasi:feature organizations
  const there = state.user?.organizations.find((o) => o.id === state.organizationId);
  for (const key of there?.permissions ?? []) held.add(key);
  // rawasi:end organizations
  return [...held];
}

/**
 * The signed-in person: who, and the short-lived token every request carries (with organizations,
 * the one they act in too: `organizations` remembers the one chosen last, by default for this run
 * only).
 */
export function createSession(
  store: TokenStore,
  // rawasi:feature organizations
  organizations: TokenStore = memoryStore(),
  // rawasi:end organizations
) {
  let state: SessionState = {
    status: 'unknown',
    accessToken: null,
    user: null,
    // rawasi:feature organizations
    organizationId: null,
    // rawasi:end organizations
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
        // rawasi:feature organizations
        organizationId: organizationToActIn(s.user, organizations.read()),
        // rawasi:end organizations
      });
    },
    setUser: (user: Me) => {
      set({
        user,
        // rawasi:feature organizations
        organizationId: organizationToActIn(user, organizations.read()),
        // rawasi:end organizations
      });
    },
    // rawasi:feature organizations
    /**
     * Acts in another of the person's organizations from the next request on (what the apps read
     * in the last one is theirs to forget). An organization they are not in is ignored.
     */
    chooseOrganization: (id: string) => {
      if (!state.user?.organizations.some((o) => o.id === id)) return;
      organizations.write(id);
      set({ organizationId: id });
    },
    // rawasi:end organizations
    end: () => {
      store.write(null);
      set({
        status: 'signed-out',
        accessToken: null,
        user: null,
        // rawasi:feature organizations
        organizationId: null,
        // rawasi:end organizations
      });
    },
  };
}

export type SessionStore = ReturnType<typeof createSession>;
