import {
  consentCookie,
  hasTags,
  readConsent,
  type ConsentAnswer,
  type TagsStarter,
} from '@rawasi/marketing';
import type { Site } from '@starter/api-types';
import { useSyncExternalStore } from 'react';
import { isStaffPage } from './options';

/** Said on the page when the visitor answers, and when they ask for the bar again. */
const ANSWERED = 'consent';
const ASKED = 'consent:open';

/** What the script in the head leaves on the page (`AnalyticsTags`). */
const page = () => window as unknown as TagsStarter;

/** Whether something here waits for the visitor's word: a platform measures, and they are asked. */
export const mayChoose = ({ codes, consent }: Site['tracking'], pathname: string): boolean =>
  consent.mode !== 'off' && hasTags(codes) && !isStaffPage(pathname);

const subscribe = (changed: () => void) => {
  window.addEventListener(ANSWERED, changed);
  return () => window.removeEventListener(ANSWERED, changed);
};

/** The answer, or `undefined` until the page's script knows: a kept page is the same for everyone. */
export const useAnswer = (): ConsentAnswer | null | undefined =>
  useSyncExternalStore<ConsentAnswer | null | undefined>(
    subscribe,
    () => readConsent(document.cookie),
    () => undefined,
  );

/** Whether the platforms' tags run: what happens on a page is told from then on. */
export const useTagsOn = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => page().tagsOn === true,
    () => false,
  );

/** The visitor's answer: the tags start at once with a yes, and are gone with the page at a no. */
export function answer(said: ConsentAnswer) {
  document.cookie = consentCookie(said, { secure: location.protocol === 'https:' });
  if (said === 'granted') page().startTags?.(true);
  window.dispatchEvent(new Event(ANSWERED));
  // What already runs cannot be taken off a page: it is loaded again without it.
  if (said === 'denied' && page().tagsOn) location.reload();
}

/** The bar again, for whoever changes their mind. */
export const askAgain = () => window.dispatchEvent(new Event(ASKED));
export const onAskedAgain = (open: () => void) => {
  window.addEventListener(ASKED, open);
  return () => window.removeEventListener(ASKED, open);
};
