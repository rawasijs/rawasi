import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { StudioMessage, StudioPlace, StudioReply } from '@starter/shared';
import { Button } from '@/components/Button';

export type Device = 'desktop' | 'phone';

/** What the rest of the admin may ask of the frame. */
export interface StudioHandle {
  send: (message: StudioMessage) => void;
  /** Before which part the point (of this window) is, or null outside the frame. */
  placeAt: (x: number, y: number) => { y: number; height: number; places: StudioPlace[] } | null;
}

/** How long the site has to answer before the person is told it does not. */
const PATIENCE_MS = 8000;
/** The narrowest the site is drawn as on a computer: a smaller frame shows it scaled down. */
const DESKTOP = 1200;
const PHONE = 390;

/**
 * The site itself in a frame (its `/studio`), showing what it is sent: nothing is saved there. It
 * is drawn at a computer's width or a phone's whatever room there is, and answers with what was
 * clicked and typed on it.
 */
export function StudioFrame({
  siteUrl,
  locale,
  device,
  messages,
  onReply,
  ref,
  covered = false,
  bare = false,
}: {
  siteUrl: string;
  locale: 'ar' | 'en';
  device: Device;
  /** What the site is told, and told again each time one of them changes. */
  messages: StudioMessage[];
  onReply?: (reply: StudioReply) => void;
  ref?: Ref<StudioHandle>;
  /** While something is dragged over it: the frame would keep the pointer to itself. */
  covered?: boolean;
  /** Edge to edge: the page has the whole window. */
  bare?: boolean;
}) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const places = useRef<StudioPlace[]>([]);
  const sent = useRef(new Map<string, string>());
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [ready, setReady] = useState(false);
  const [late, setLate] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const origin = new URL(siteUrl).origin;
  const src = `${siteUrl.replace(/\/$/, '')}${locale === 'en' ? '/en' : ''}/studio`;

  const send = useCallback(
    (message: StudioMessage) =>
      frame.current?.contentWindow?.postMessage({ studio: message }, origin),
    [origin],
  );

  const reply = useRef(onReply);
  useEffect(() => {
    reply.current = onReply;
  });
  useEffect(() => {
    const onMessage = (e: MessageEvent<{ studio?: StudioReply } | null>) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return;
      const said = e.data?.studio;
      if (!said) return;
      if (said.kind === 'ready') {
        // It may have loaded again: everything is told anew.
        sent.current.clear();
        setLate(false);
        setReady(true);
        setAttempt((n) => n + 1);
      } else if (said.kind === 'places') places.current = said.places;
      else reply.current?.(said);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [origin]);

  useEffect(() => {
    if (!ready) return;
    for (const m of messages) {
      const text = JSON.stringify(m);
      if (sent.current.get(m.kind) === text) continue;
      sent.current.set(m.kind, text);
      send(m);
    }
  }, [ready, attempt, messages, send]);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [ready, late]);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setRoom({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const size = new ResizeObserver(measure);
    size.observe(el);
    return () => size.disconnect();
  }, []);

  const width = device === 'phone' ? PHONE : Math.max(DESKTOP, room.width);
  const scale = room.width ? Math.min(1, room.width / width) : 1;
  // A phone stands in the frame at a phone's height, the room around it.
  const height = device === 'phone' ? Math.min(room.height, 862) : room.height / scale;

  useImperativeHandle(
    ref,
    () => ({
      send,
      placeAt: (x, y) => {
        const at = frame.current?.getBoundingClientRect();
        if (!at || x < at.left || x > at.right || y < at.top || y > at.bottom) return null;
        return { y: (y - at.top) / scale, height: at.height / scale, places: places.current };
      },
    }),
    [send, scale],
  );

  return (
    <div
      ref={box}
      dir="ltr"
      className={`relative flex min-h-0 min-w-0 flex-1 justify-center overflow-hidden ${device === 'phone' ? 'items-center' : ''}`}
    >
      <iframe
        ref={frame}
        src={src}
        title={t('cms.builder.frame')}
        className={`origin-top shrink-0 border-0 bg-surface ${device === 'phone' ? 'rounded-[34px] border-[9px] border-[#16181a] shadow-[0_2px_14px_rgb(0_0_0/0.16)]' : bare ? '' : 'rounded-xl shadow-[0_2px_14px_rgb(0_0_0/0.16)]'} ${covered ? 'pointer-events-none' : ''}`}
        style={{
          width,
          height: height || '100%',
          transform: scale < 1 ? `scale(${scale})` : undefined,
        }}
      />
      {late && !ready && (
        <div
          role="status"
          dir="rtl"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ground p-6 text-center"
        >
          <p className="max-w-[420px] font-semibold">{t('cms.builder.unreachable')}</p>
          <p className="max-w-[420px] text-muted">
            {t('cms.builder.unreachableHint', { url: siteUrl })}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setLate(false);
              if (frame.current) frame.current.src = src;
            }}
          >
            {t('common.retry')}
          </Button>
        </div>
      )}
    </div>
  );
}
