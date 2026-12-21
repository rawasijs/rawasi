import { createContext, useContext, type CSSProperties } from 'react';
import { isMediaPoint, sectionItems, type MediaPoint } from '@rawasi/cms';
import type { MediaRef, PostCard, SectionBlock } from '@starter/api-types';

export type Data = Record<string, unknown>;

/** A text field, or nothing. */
export const str = (data: Data, name: string): string =>
  typeof data[name] === 'string' ? data[name] : '';
export const items = (data: Data): Data[] => sectionItems(data);
export const point = (data: Data, name = 'media'): MediaPoint | null => {
  const value = data[name];
  return isMediaPoint(value) ? value : null;
};

/** What a section is drawn with, beside its own fields. */
export interface SectionProps {
  data: Data;
  style: SectionBlock['style'];
}

interface Place {
  /** The section's place in the body: where its texts are (`3.data`). */
  index: number;
  /** Which of its versions this is: the one for every screen, or phones' own (`3.phone`). */
  layer?: 'data' | 'phone';
  media: ReadonlyMap<string, MediaRef>;
  posts: readonly PostCard[];
}
const Section = createContext<Place>({ index: 0, media: new Map(), posts: [] });
export const SectionPlace = Section.Provider;
export const useSection = () => useContext(Section);

export const COLUMN = 'mx-auto w-full max-w-6xl px-5 sm:px-8';

/** Crops a picture around the point that must stay in view. */
export const cropAt = (m: MediaPoint): CSSProperties => ({ objectPosition: `${m.x}% ${m.y}%` });
