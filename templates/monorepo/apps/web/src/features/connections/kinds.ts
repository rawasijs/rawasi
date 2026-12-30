import type { ParseKeys } from 'i18next';
import { useLocation } from 'react-router';
import { api } from '@/api/client';
import { keys } from '@/api/keys';

type ConnectionsApi = typeof api.connections;

/** Whose programs a page is about: where they are kept, and what their keys are named after. */
export interface ProgramsKind {
  resource: string;
  /** Its pages' address. */
  to: string;
  queryKey: readonly unknown[];
  api: ConnectionsApi;
  title: ParseKeys;
  subtitle: ParseKeys;
}

/**
 * The programs that work here.
 * rawasi:feature organizations
 * In the organization the person acts in.
 * rawasi:end organizations
 */
export const PROGRAMS: ProgramsKind = {
  resource: 'connections',
  to: '/connections',
  queryKey: keys.connections,
  api: api.connections,
  title: 'connections.title',
  subtitle: 'connections.subtitle',
};
// rawasi:feature organizations

/** The programs of the people who run the app. */
export const STAFF_PROGRAMS: ProgramsKind = {
  resource: 'platform-connections',
  to: '/platform/connections',
  queryKey: keys.platformConnections,
  api: api.platformConnections,
  title: 'connections.staffTitle',
  subtitle: 'connections.staffSubtitle',
};
// rawasi:end organizations

const KINDS: readonly ProgramsKind[] = [
  // rawasi:feature organizations
  STAFF_PROGRAMS,
  // rawasi:end organizations
  PROGRAMS,
];

/** The kind of the page on screen, by its address. */
export function useKind(): ProgramsKind {
  const { pathname } = useLocation();
  return KINDS.find((k) => pathname.startsWith(k.to)) ?? PROGRAMS;
}
