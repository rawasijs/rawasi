import { useLocation } from 'react-router';

/** Where a page goes back to: its address, its name, and what it was itself opened with. */
export interface ListLink {
  to: string;
  label: string;
  state?: unknown;
}

/** What a list's link hands to a record's page: the list as it was, to go back to. */
export interface FromList {
  /** The list's search, filters and page (`?search=…&page=2`). */
  list: string;
}

/** What any other page hands to one it opens (a campaign's page, to its builder): itself. */
export interface FromPage {
  back: ListLink;
}

/** The state of a link from the list on screen to one of its records. */
export const useFromList = (): FromList => ({ list: useLocation().search });

/** The state of a link from the page on screen, called `label`, to one that comes back to it. */
export function useFromPage(label: string): FromPage {
  const { pathname, search, state } = useLocation() as {
    pathname: string;
    search: string;
    state: unknown;
  };
  return { back: { to: pathname + search, label, state } };
}

/** The way back: to the page that led here if it asked for that, or to the list as it was left. */
export function useWayBack(list: ListLink): ListLink {
  const { state } = useLocation() as { state: Partial<FromList & FromPage> | null };
  if (state?.back) return state.back;
  return { ...list, to: list.to + (typeof state?.list === 'string' ? state.list : '') };
}
