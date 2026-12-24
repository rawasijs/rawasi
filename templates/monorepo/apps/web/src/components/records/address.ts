import { useLocation } from 'react-router';

/** What a list's link hands to a record's page: the list as it was, to go back to. */
export interface FromList {
  /** The list's search, filters and page (`?search=…&page=2`). */
  list: string;
}

/** The state of a link from the list on screen to one of its records. */
export const useFromList = (): FromList => ({ list: useLocation().search });

/** The way back to a list: as the person left it, when they came from it. */
export function useWayBack(to: string): string {
  const { state } = useLocation() as { state: Partial<FromList> | null };
  return to + (typeof state?.list === 'string' ? state.list : '');
}
