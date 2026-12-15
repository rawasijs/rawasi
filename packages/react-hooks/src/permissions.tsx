import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createCan, type Can as CanApi } from '@rawasi/shared';

const PermissionsContext = createContext<CanApi>(createCan([]));

export interface PermissionsProviderProps {
  /** The signed-in person's permission keys (from the bootstrap/me call). */
  permissions: readonly string[];
  isAdmin?: boolean;
  children: ReactNode;
}

/** Puts the person's permissions where every screen can check them. Never a role name. */
export function PermissionsProvider({
  permissions,
  isAdmin = false,
  children,
}: PermissionsProviderProps) {
  const value = useMemo(() => createCan(permissions, isAdmin), [permissions, isAdmin]);
  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

/** `const { can } = useCan(); can('tasks:update')`. Hides what the API would refuse anyway. */
export function useCan(): CanApi {
  return useContext(PermissionsContext);
}

export interface CanProps {
  /** Needs all of these. */
  permission?: string | string[];
  /** Needs any of these. */
  anyOf?: string[];
  fallback?: ReactNode;
  children: ReactNode;
}

/** Renders its children only for someone who holds the permission. */
export function Can({ permission, anyOf, fallback = null, children }: CanProps) {
  const can = useCan();
  const all = permission === undefined ? [] : Array.isArray(permission) ? permission : [permission];
  const allowed = can.canAll(...all) && (!anyOf || can.canAny(...anyOf));
  return <>{allowed ? children : fallback}</>;
}
