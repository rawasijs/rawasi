import { useEffect, useLayoutEffect, type RefObject } from 'react';

/** Wide enough for the chat to stand beside the page (Tailwind's `sm`). */
const WIDE = '(min-width: 40rem)';
export const isPhone = () => !window.matchMedia?.(WIDE).matches;

/** Whether something under the finger, inside the box, has more to scroll to. */
function scrollsInside(box: HTMLElement, from: EventTarget | null): boolean {
  for (let el = from as HTMLElement | null; el && el !== box; el = el.parentElement) {
    const { overflowY, overflowX } = getComputedStyle(el);
    if (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight) return true;
    if (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

/**
 * While `on`, the page behind a box that covers it stays where it is: it does not scroll, nor does a
 * finger dragged over the box's still parts move it (an iPhone moves it in spite of `overflow`,
 * once its keyboard is up).
 */
export function usePageHeld(box: RefObject<HTMLElement | null>, on = true) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!on || !el) return;
    const { style, clientWidth } = document.documentElement;
    const was = { overflow: style.overflow, paddingInlineEnd: style.paddingInlineEnd };
    // The room the scrollbar leaves is kept, so nothing jumps sideways.
    const bar = window.innerWidth - clientWidth;
    style.overflow = 'hidden';
    if (bar > 0) style.paddingInlineEnd = `${bar}px`;
    const hold = (e: TouchEvent) => {
      // Two fingers are zooming in.
      if (e.touches.length === 1 && e.cancelable && !scrollsInside(el, e.target))
        e.preventDefault();
    };
    el.addEventListener('touchmove', hold, { passive: false });
    return () => {
      el.removeEventListener('touchmove', hold);
      Object.assign(style, was);
    };
  }, [box, on]);
}

/**
 * What a phone's keyboard leaves of the screen, as `--seen` (its height) and `--seen-top` on the
 * box: one that covers the page fits it, so what is written in stays over the keyboard.
 */
export function useSeen(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const seen = window.visualViewport;
    const el = box.current;
    if (!seen || !el) return;
    const fit = () => {
      // Zoomed in by hand: the box stays as it is, or it would shrink under the fingers.
      if (seen.scale > 1.05) return;
      el.style.setProperty('--seen', `${Math.round(seen.height)}px`);
      el.style.setProperty('--seen-top', `${Math.round(seen.offsetTop)}px`);
    };
    fit();
    seen.addEventListener('resize', fit);
    seen.addEventListener('scroll', fit);
    return () => {
      seen.removeEventListener('resize', fit);
      seen.removeEventListener('scroll', fit);
    };
  }, [box]);
}
