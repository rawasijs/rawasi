import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { isMediaPoint, type MediaPoint } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import type { MediaRef } from '@starter/api-types';
import { Button } from '@/components/Button';
import { MediaPicker } from '../components/MediaPicker';
import { isFilm } from '../media/kinds';

const within = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-5, 0],
  ArrowRight: [5, 0],
  ArrowUp: [0, -5],
  ArrowDown: [0, 5],
};

/**
 * A picture or a film of the library, with the point of it that must stay in view: a phone shows a
 * tall slice of a wide film, and this says which. A click puts the point; the arrows move it.
 */
export function MediaField({
  label,
  hint,
  error,
  accept = 'any',
  value,
  onChange,
  media,
  onMedia,
}: {
  label: string;
  hint?: string;
  error?: string;
  accept?: 'image' | 'film' | 'any';
  value: unknown;
  onChange: (value: MediaPoint | null) => void;
  media: Readonly<Record<string, MediaRef>>;
  onMedia: (media: MediaRef) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const point = isMediaPoint(value) ? value : null;
  const file = point ? media[point.id] : undefined;
  const still = file && (isFilm(file) ? file.poster : file.url);
  const put = (e: MouseEvent<HTMLElement>) => {
    // A press of Enter is a click with no place.
    if (!point || e.detail === 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    onChange({
      ...point,
      x: within(((e.clientX - box.left) / box.width) * 100),
      y: within(((e.clientY - box.top) / box.height) * 100),
    });
  };
  const move = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (!step || !point) return;
    e.preventDefault();
    onChange({ ...point, x: within(point.x + step[0]), y: within(point.y + step[1]) });
  };
  const pick = accept === 'image' ? t('cms.blocks.pickImage') : t('cms.builder.pickMedia');
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      {point && (
        <button
          type="button"
          dir="ltr"
          onClick={put}
          onKeyDown={move}
          aria-label={t('cms.builder.focus', { x: point.x, y: point.y })}
          title={t('cms.builder.focusHint')}
          className="relative block w-full cursor-crosshair overflow-hidden rounded-[10px] border border-line bg-sunken"
        >
          {still ? (
            <img src={still} alt="" className="block w-full" draggable={false} />
          ) : file && isFilm(file) ? (
            <video src={file.url} muted playsInline preload="metadata" className="block w-full" />
          ) : (
            <span className="block h-28" />
          )}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-black/25 shadow-[0_0_0_1.5px_rgb(0_0_0/0.55)]"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          />
        </button>
      )}
      {point && <span className="text-[12.5px] text-faint">{t('cms.builder.focusHint')}</span>}
      <span className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={accept === 'image' ? 'image' : 'film'}
          onClick={() => setOpen(true)}
        >
          {point ? t('cms.builder.change') : pick}
        </Button>
        {point && (
          <Button variant="ghost" onClick={() => onChange(null)}>
            {t('cms.builder.take')}
          </Button>
        )}
      </span>
      {(error ?? hint) && (
        <span className={`text-[12.5px] ${error ? 'text-danger' : 'text-faint'}`}>
          {error ?? hint}
        </span>
      )}
      <MediaPicker
        open={open}
        accept={accept}
        onClose={() => setOpen(false)}
        onPick={(m) => {
          onMedia(m);
          onChange({ id: m.id, x: 50, y: 50 });
        }}
      />
    </div>
  );
}
