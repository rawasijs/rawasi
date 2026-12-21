import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { MediaPoint } from '@rawasi/cms';
import { useStrings } from '../../lib/i18n';
import { cropAt, useSection } from './data';

/** What the visitor chose with the pause button; until then films play, unless they asked for less motion. */
let choice: boolean | null = null;
const listeners = new Set<() => void>();
const playing = () => choice ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useFilmsPlay = () => useSyncExternalStore(subscribe, playing, () => true);

/**
 * A film (or a picture) that fills its box. Its first frame shows until it plays; it loads once it
 * is near and plays only while it is seen. One that plays once holds its last frame, and starts
 * over when it is come back to. Films are muted: they are the ground behind words.
 */
export function Film({
  at,
  on = true,
  loop = true,
  eager = false,
}: {
  at: MediaPoint | null;
  /** Whether its scene is the one shown. */
  on?: boolean;
  loop?: boolean;
  /** Loads with the page: the first thing seen. */
  eager?: boolean;
}) {
  const { media } = useSection();
  const file = at ? media.get(at.id) : undefined;
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const rewind = useRef(false);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [started, setStarted] = useState(false);
  const play = useFilmsPlay();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const loads = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNear(true);
      },
      { rootMargin: '80% 0px' },
    );
    const plays = new IntersectionObserver(([entry]) => setSeen(Boolean(entry?.isIntersecting)), {
      threshold: loop ? 0.05 : 0.5,
    });
    loads.observe(el);
    plays.observe(el);
    return () => {
      loads.disconnect();
      plays.disconnect();
    };
  }, [loop]);

  const entered = seen && on;
  useEffect(() => {
    if (!entered) rewind.current = !loop;
  }, [entered, loop]);
  const run = near && entered && play;
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (!run) {
      el.pause();
      return;
    }
    if (rewind.current) el.currentTime = 0;
    rewind.current = false;
    // Refused (a phone saving power): the still stays.
    el.play().catch(() => undefined);
  }, [run, file?.url]);

  const isFilm = file?.mime.startsWith('video/') ?? false;
  const still = isFilm ? file?.poster : file?.url;
  const fill = 'absolute inset-0 size-full object-cover';
  return (
    <div ref={box} aria-hidden="true" className="absolute inset-0 overflow-hidden bg-nav">
      {at && still && (
        <img
          src={still}
          alt=""
          style={cropAt(at)}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          className={fill}
        />
      )}
      {at && isFilm && near && (
        <video
          key={file?.url}
          ref={video}
          src={file?.url}
          muted
          playsInline
          loop={loop}
          preload="auto"
          tabIndex={-1}
          style={cropAt(at)}
          onPlaying={() => setStarted(true)}
          className={`${fill} transition-opacity duration-700 ${started ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
}

/** Stops every film on the page, or plays them again (what moves must be stoppable). */
export function FilmsButton({ className = '' }: { className?: string }) {
  const words = useStrings().sections;
  const play = useFilmsPlay();
  return (
    <button
      type="button"
      onClick={() => {
        choice = !playing();
        listeners.forEach((listener) => listener());
      }}
      aria-label={play ? words.pause : words.play}
      className={`z-10 hidden size-11 shrink-0 items-center justify-center rounded-full border border-white/40 bg-black/25 text-white hover:bg-black/50 js:flex ${className}`}
    >
      <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true">
        {play ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}
      </svg>
    </button>
  );
}

/** Keeps words readable over any film: darkest behind them, on the side the page starts. */
export const SHADE =
  'pointer-events-none absolute inset-0 from-black/80 via-black/45 to-black/10 max-lg:bg-linear-to-t lg:ltr:bg-linear-to-r lg:rtl:bg-linear-to-l';
