import { seoLevel } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';

const TONES = {
  good: 'border-brand text-brand',
  warn: 'border-amber text-amber',
  bad: 'border-danger text-danger',
} as const;

/** A page's score in a ring: green, amber or red by how ready it is for search. */
export function SeoScore({ score, size = 'size-11' }: { score: number; size?: string }) {
  const { t } = useTranslation();
  return (
    <span
      role="img"
      aria-label={t('cms.seo.scoreOf', { score })}
      className={`num flex shrink-0 items-center justify-center rounded-full border-[3px] text-[13.5px] font-bold ${size} ${TONES[seoLevel(score)]}`}
    >
      {score}
    </span>
  );
}

const RING = { good: 'stroke-brand', warn: 'stroke-amber', bad: 'stroke-danger' } as const;

/** A page's score as a ring that fills to it. */
export function SeoGauge({ score, size = 96 }: { score: number; size?: number }) {
  const { t } = useTranslation();
  const r = 42;
  const around = 2 * Math.PI * r;
  return (
    <span
      role="img"
      aria-label={t('cms.seo.scoreOf', { score })}
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-sunken" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${(around * score) / 100} ${around}`}
          className={RING[seoLevel(score)]}
        />
      </svg>
      <span className="num font-display font-bold" style={{ fontSize: size * 0.3 }}>
        {score}
      </span>
    </span>
  );
}
