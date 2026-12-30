/**
 * What the admin and the site say to each other in the studio (the site's `/studio` in a frame of
 * the admin's): the admin sends the draft it holds, the site tells what was clicked and typed. Each
 * checks the other's origin. Messages travel as `{ studio: … }`.
 */
export type StudioMessage =
  /** The page as it is now: `{ title, summary, blocks, media, forms, fixed, frame }`. */
  | { kind: 'draft'; draft: unknown }
  /** Parts of the site's details to wear instead of the saved ones (the identity). */
  | { kind: 'site'; site: unknown }
  | {
      kind: 'select';
      index: number | null;
      scroll?: boolean;
      item?: number | null;
      /** The part's settings are out of sight: its toolbar offers them. */
      settings?: boolean;
    }
  /** While a section is dragged near an edge of the frame. */
  | { kind: 'scroll'; by: number }
  /** A section dragged from the library would land before this one (null: nowhere). */
  | { kind: 'drop'; index: number | null };

export interface StudioPlace {
  index: number;
  top: number;
  bottom: number;
}

export type StudioReply =
  | { kind: 'ready' }
  | { kind: 'select'; index: number }
  /** A text typed over on the page: its path in the body (`3.data.items.0.title`). */
  | { kind: 'edit'; path: string; text: string }
  /** Where each part is in the frame, whenever that changes. */
  | { kind: 'places'; places: StudioPlace[] }
  | { kind: 'key'; key: StudioKey }
  /** A button of the toolbar on the chosen part, on the page. */
  | { kind: 'act'; index: number; act: StudioAct };

export type StudioAct = 'settings' | 'remove' | 'hide' | 'duplicate' | 'up' | 'down';

/** A key of the admin's pressed while the site has the keyboard (`close` is Escape). */
export type StudioKey = 'save' | 'find' | 'undo' | 'redo' | 'close';
