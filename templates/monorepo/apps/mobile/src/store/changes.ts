import { useHomeStore } from './slices/home.slice';
import { useSessionsStore } from './slices/sessions.slice';
import { useUsersStore } from './slices/users.slice';

/**
 * After a change, the screens that show it reload when next seen (like the web's query
 * invalidation): a person added or changed touches the people list and the home figures.
 */
export function usersChanged() {
  useUsersStore.getState().markStale();
  useHomeStore.getState().markStale();
}

/** My devices changed (a new password signs the others out): their list reloads when next seen. */
export function sessionsChanged() {
  useSessionsStore.getState().markStale();
}
