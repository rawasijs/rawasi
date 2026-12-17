import { useHomeStore } from './slices/home.slice';
import { useMembersStore } from './slices/members.slice';
import { useSessionsStore } from './slices/sessions.slice';

/**
 * After a change, the screens that show it reload when next seen (like the web's query
 * invalidation): a member changed or let go touches the people list and the home figures.
 */
export function membersChanged() {
  useMembersStore.getState().markStale();
  useHomeStore.getState().markStale();
}

/**
 * The person acts in another organization: what was read in the last one is forgotten, and the
 * screens read the new one's (a list from its first page, the home figures when next seen).
 */
export function organizationChanged() {
  useMembersStore.getState().setFilters({ search: '' });
  useHomeStore.getState().markStale();
}

/** My devices changed (a new password signs the others out): their list reloads when next seen. */
export function sessionsChanged() {
  useSessionsStore.getState().markStale();
}
