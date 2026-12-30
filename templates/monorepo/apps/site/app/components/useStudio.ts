import { createContext, useContext } from 'react';
import type { Block, MediaRef, PublicForm, PublicPage, Site } from '@starter/api-types';
import type { StudioAct } from '@starter/shared';
import { useLinkTo } from '../lib/links';

/**
 * The studio: this site inside the admin, showing a page (or an identity) as it is being changed.
 * The admin sends what it holds, nothing is saved here; a click or a word typed on the page goes
 * back to it. Only at `/studio`, and only to the admin's own address (`APP_URL`).
 */
export interface StudioDraft {
  title: string;
  summary: string | null;
  blocks: Block[];
  media: MediaRef[];
  /** The staff's forms its sections name. */
  forms?: PublicForm[];
  /** Parts kept elsewhere (a shared section), by their place: looked at here, not typed over. */
  fixed?: number[];
  /** What stands around the page; the whole site around a post. */
  frame?: PublicPage['frame'];
  /** Only to be looked at (the identity being tried on it), not changed. */
  still?: boolean;
}

export interface StudioState {
  draft: StudioDraft | null;
  site: Partial<Site> | null;
  selected: number | null;
  /** The chosen part's settings are out of sight in the admin: its toolbar offers them. */
  settings: boolean;
  /** Where a section being dragged from the library would land. */
  drop: number | null;
  /** The text at `path` of the draft was typed over. */
  edit: (path: string, text: string) => void;
  /** A button of the toolbar on the chosen part. */
  act: (index: number, act: StudioAct) => void;
}

export const Studio = createContext<StudioState | null>(null);

/** What the admin sent, or null everywhere but in the studio. */
export const useStudio = () => useContext(Studio);

/** The studio while the page in it is being changed: its parts can be chosen and typed over. */
export function useEditing() {
  const studio = useStudio();
  return studio?.draft?.still ? null : studio;
}

/**
 * Whether a button is drawn: when it opens something (one to the site's WhatsApp is left out while
 * the settings hold no number). While its page is being changed it always is, to be chosen.
 */
export function useOpens(href: string): boolean {
  const link = useLinkTo(href);
  return useEditing() !== null || link !== null;
}
