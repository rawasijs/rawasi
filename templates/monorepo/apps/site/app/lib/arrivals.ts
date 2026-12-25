import {
  countedSource,
  readSource,
  rememberSource,
  type ConsentMode,
  type VisitSource,
} from '@rawasi/marketing';
import type { SiteApi } from '@starter/api-client';
import { useEffect, useRef } from 'react';
import { useLocation, useMatches } from 'react-router';
import { useTagsOn } from './consent';
import { messageId } from './contact';
import { useContactPress } from './moments';
import { firstTime } from './once';
import { isStaffPage } from './options';

/**
 * Where this visit came from, kept for the tab and, once the visitor may be known, for the next
 * ones: the same however often it is asked.
 */
export const sourceNow = (at: { pathname: string; search: string }, mode: ConsentMode) =>
  rememberSource({
    ...at,
    hostname: location.hostname,
    referrer: document.referrer,
    cookies: document.cookie,
    mode,
    now: new Date(),
    stores: () => ({ tab: sessionStorage, browser: localStorage }),
  });

/** The page of the CMS on screen, by its number: what brings people is counted on it. */
function usePageId(): string {
  const data = useMatches().at(-1)?.loaderData as
    { page?: { id?: string }; home?: { page?: { id?: string } | null } } | undefined;
  return data?.page?.id ?? data?.home?.page?.id ?? '';
}

const send = (said: Record<string, string>, source: VisitSource) =>
  navigator.sendBeacon?.(
    '/arrival',
    new URLSearchParams({ ...said, source: JSON.stringify(source) }),
  );

/**
 * What brings visitors, for the admin's report: a visit where it began, each page of the CMS once a
 * visit, and whoever pressed WhatsApp or the phone there. Counted, never who it was.
 */
export function useArrivals(mode: ConsentMode, counted = true) {
  const { pathname, search } = useLocation();
  const page = usePageId();
  const agreed = useTagsOn();
  const isCounted = counted && !isStaffPage(pathname);
  // The address as the page opened: a word searched for on it later is no other visit.
  const arrived = useRef(search);
  useEffect(() => {
    arrived.current = search;
    // From the page they land on, whether or not it asks for anything; again once they agree.
    if (isCounted) sourceNow({ pathname, search }, mode);
  }, [pathname, search, mode, agreed, isCounted]);
  useEffect(() => {
    if (!isCounted) return;
    const isNew = firstTime('arrival');
    const isNewToPage = page !== '' && firstTime(`arrival:${page}`);
    if (!isNew && !isNewToPage) return;
    const source = sourceNow({ pathname, search: arrived.current }, mode);
    send({ new: isNew ? '1' : '0', ...(isNewToPage ? { page } : {}) }, source);
  }, [pathname, page, mode, isCounted]);
  useContactPress(() => {
    if (!isCounted || !firstTime(`contact:${page}`)) return;
    const source = sourceNow({ pathname, search: arrived.current }, mode);
    send({ contact: '1', ...(page ? { page } : {}) }, source);
  });
}

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

/** What `useArrivals` said, counted by the API: the advert, and whose click it was, never its id. */
export function countArrival(api: SiteApi['marketing'], said: FormData): Promise<void> {
  const pageId = messageId(text(said, 'page')) ?? undefined;
  const source = countedSource(readSource(text(said, 'source')));
  return said.get('contact') === '1'
    ? api.contacted({ pageId, source })
    : api.visited({
        isNew: said.get('new') === '1',
        isNewToPage: pageId !== undefined,
        pageId,
        source,
      });
}
