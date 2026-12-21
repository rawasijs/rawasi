import { createContext, useContext } from 'react';
import type { Block, MediaRef, Site } from '@starter/api-types';
import type { StudioAct } from '@starter/shared';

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
  /** Only to be looked at (the identity being tried on it), not changed. */
  still?: boolean;
}

export interface StudioState {
  draft: StudioDraft | null;
  site: Partial<Site> | null;
  selected: number | null;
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
