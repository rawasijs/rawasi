import {
  momentKey,
  tellPage,
  tellTags,
  type Moment,
  type MomentDetails,
  type TagsPage,
} from '@rawasi/marketing';
import type { Site } from '@starter/api-types';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { useTagsOn } from './consent';
import { firstTime } from './once';
import { useSite } from './site';

type Codes = Site['tracking']['codes'];
type ContactMethod = 'phone' | 'whatsapp';
/** What the connected platforms left on the page, where they run. */
const page = () => window as unknown as TagsPage;

/** A moment told to every platform that runs on the page; one with a number, once in the tab. */
function tell(codes: Codes, moment: Moment, details: MomentDetails) {
  const key = momentKey(moment, details);
  if (key === null || firstTime(key)) tellTags(page(), codes, moment, details);
}

/** The moment that a page is: told when it opens, or when the visitor agrees while on it. */
export function useTell(moment: Moment | null, details: MomentDetails = {}) {
  const codes = useSite()?.tracking.codes;
  const on = useTagsOn();
  const what = JSON.stringify(details);
  useEffect(() => {
    if (on && codes && moment) tell(codes, moment, JSON.parse(what) as MomentDetails);
  }, [on, codes, moment, what]);
}

/** A press on WhatsApp or the phone, from wherever on the page it is. */
export function useContactPress(pressed: (method: ContactMethod) => void) {
  const latest = useRef(pressed);
  useEffect(() => {
    latest.current = pressed;
  });
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.(
        'a[href*="wa.me/"], a[href^="tel:"]',
      );
      if (link)
        latest.current(link.getAttribute('href')!.startsWith('tel:') ? 'phone' : 'whatsapp');
    };
    // Before anything on the page can stop the press.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
}

/** On every page: one more opened without a full load, and a press on WhatsApp or the phone. */
export function useMoments(codes: Codes) {
  const { pathname } = useLocation();
  const seen = useRef(pathname);
  useEffect(() => {
    if (seen.current === pathname) return;
    seen.current = pathname;
    tellPage(page());
  }, [pathname]);
  useContactPress((method) => tell(codes, 'contact', { method }));
}
