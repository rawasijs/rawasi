import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Site } from '@starter/api-types';
import type { StudioKey, StudioMessage, StudioReply } from '@starter/shared';
import { Studio, type StudioDraft, type StudioState } from './useStudio';

export function StudioProvider({ admin, children }: { admin: string; children: ReactNode }) {
  const [draft, setDraft] = useState<StudioDraft | null>(null);
  const [site, setSite] = useState<Partial<Site> | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const [drop, setDrop] = useState<number | null>(null);
  /** The text being typed here: the admin's echo of it must not move the caret. */
  const typing = useRef<string | null>(null);

  const reply = useCallback(
    (message: StudioReply) => window.parent.postMessage({ studio: message }, admin),
    [admin],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent<{ studio?: StudioMessage } | null>) => {
      if (event.origin !== admin || event.source !== window.parent) return;
      const message = event.data?.studio;
      switch (message?.kind) {
        case 'draft':
          setDraft(message.draft as StudioDraft);
          break;
        case 'site':
          setSite(message.site as Partial<Site>);
          break;
        case 'select': {
          setSelected(message.index);
          setSettings(message.settings ?? false);
          const at = message.index;
          if (message.scroll && at !== null) scrollToBlock(at, message.item ?? null);
          break;
        }
        case 'scroll':
          window.scrollBy(0, message.by);
          break;
        case 'drop':
          setDrop(message.index);
          break;
      }
    };
    window.addEventListener('message', onMessage);
    reply({ kind: 'ready' });
    return () => window.removeEventListener('message', onMessage);
  }, [admin, reply]);

  // Where each part is on the screen: the admin works out where a dragged one lands.
  useEffect(() => {
    const measure = () =>
      reply({
        kind: 'places',
        // A version another screen shows takes no room: it is no place to land.
        places: [...document.querySelectorAll<HTMLElement>('[data-block]')]
          .filter((el) => el.offsetParent !== null)
          .map((el) => {
            const box = el.getBoundingClientRect();
            return { index: Number(el.dataset.block), top: box.top, bottom: box.bottom };
          }),
      });
    let frame = 0;
    const ask = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    ask();
    const size = new ResizeObserver(ask);
    size.observe(document.body);
    window.addEventListener('scroll', ask, { passive: true });
    return () => {
      size.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', ask);
    };
  }, [reply, draft]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      // Nothing leads anywhere here: a click chooses a part.
      if (target?.closest('a, button[type="submit"], summary')) event.preventDefault();
      const block = target?.closest<HTMLElement>('[data-block]');
      if (block) reply({ kind: 'select', index: Number(block.dataset.block) });
    };
    const onKey = (event: KeyboardEvent) => {
      const typed = document.activeElement;
      const typing = typed instanceof HTMLElement && typed.isContentEditable;
      let key: StudioKey | undefined;
      if (event.key === 'Escape') {
        // Out of the text being typed first.
        if (typing) typed.blur();
        else key = 'close';
      } else if (event.metaKey || event.ctrlKey) {
        const keys: Record<string, StudioKey> = { KeyS: 'save', KeyK: 'find' };
        // A text being typed has its own steps back.
        if (!typing) Object.assign(keys, { KeyZ: event.shiftKey ? 'redo' : 'undo', KeyY: 'redo' });
        key = keys[event.code];
      }
      if (!key) return;
      event.preventDefault();
      reply({ kind: 'key', key });
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [reply]);

  const state = useMemo<StudioState>(
    () => ({
      draft,
      site,
      selected,
      settings,
      drop,
      edit: (path, text) => {
        typing.current = path;
        reply({ kind: 'edit', path, text });
      },
      act: (index, act) => reply({ kind: 'act', index, act }),
    }),
    [draft, site, selected, settings, drop, reply],
  );
  return <Studio.Provider value={state}>{children}</Studio.Provider>;
}

function scrollToBlock(index: number, item: number | null) {
  const el = [...document.querySelectorAll<HTMLElement>(`[data-block="${index}"]`)].find(
    (x) => x.offsetParent !== null,
  );
  if (!el) return;
  const items = Number(el.dataset.items ?? 0);
  const room = el.offsetHeight - window.innerHeight;
  // Inside films that change with the scroll, to the one asked for.
  const within = item !== null && items > 1 && room > 0 ? (room * (item + 0.4)) / items : 0;
  // Not under a header that stays in place.
  const bar = document.querySelector<HTMLElement>('header');
  const over = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: el.offsetTop + within - over, behavior: calm ? 'auto' : 'smooth' });
}
