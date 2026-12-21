import { useId, useLayoutEffect, useRef, useState } from 'react';

const HEIGHT = 210;
const TOP = 34;
const FOOT = 30;
const SIDE = 10;

export interface ChartPoint {
  /** Under the chart, and beside the point's figure. */
  label: string;
  value: number;
}

/**
 * One series over time in the colour of the text around it, drawn at its own width. Time runs as
 * the page reads: from right to left in Arabic. The last point says its figure; the pointer, any
 * other's. `summary` is what a screen reader hears.
 */
export function AreaChart({
  points,
  format,
  summary,
}: {
  points: ChartPoint[];
  format: (value: number) => string;
  summary: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const fill = useId();
  const [width, setWidth] = useState(640);
  const [hovered, setHovered] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setWidth(el.clientWidth || 640);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const last = points.length - 1;
  if (last < 1) return null;
  const max = Math.max(...points.map((p) => p.value), 1);
  const floor = HEIGHT - FOOT;
  const at = points.map((p, i) => ({
    x: width - SIDE - (i * (width - 2 * SIDE)) / last,
    y: TOP + (floor - TOP) * (1 - p.value / max),
  }));
  const line = at
    .map((p, i) => {
      const before = at[i - 1];
      if (!before) return `M${p.x},${p.y}`;
      const middle = (before.x + p.x) / 2;
      return `C${middle},${before.y} ${middle},${p.y} ${p.x},${p.y}`;
    })
    .join('');
  const shown = Math.min(hovered ?? last, last);
  const point = at[shown]!;
  // The figure sits above every part of the line it would cover.
  const textX = Math.min(width - 66, Math.max(66, point.x));
  const textY = Math.max(
    14,
    Math.min(...at.filter((p) => Math.abs(p.x - textX) < 78).map((p) => p.y)) - 13,
  );
  const ends = [0, Math.round(last / 2), last];
  return (
    <svg
      ref={ref}
      role="img"
      aria-label={summary}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      className="block h-[210px] w-full touch-pan-y"
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const along = (width - SIDE - (e.clientX - box.left)) / ((width - 2 * SIDE) / last);
        setHovered(Math.min(last, Math.max(0, Math.round(along))));
      }}
      onPointerLeave={() => setHovered(null)}
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.26" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${at[last]!.x},${floor}L${at[0]!.x},${floor}Z`} fill={`url(#${fill})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <line
        x1={point.x}
        x2={point.x}
        y1={textY + 8}
        y2={floor}
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeDasharray="3 4"
      />
      <circle cx={point.x} cy={point.y} r="5" fill="currentColor" />
      <text
        x={textX}
        y={textY}
        textAnchor="middle"
        fill="currentColor"
        fontSize="14"
        fontWeight="600"
      >
        {`${format(points[shown]!.value)} · ${points[shown]!.label}`}
      </text>
      {ends.map((i, n) => (
        <text
          key={i}
          x={at[i]!.x}
          y={HEIGHT - 8}
          // `start` is the right-hand end in a right-to-left page.
          textAnchor={(['start', 'middle', 'end'] as const)[n]}
          fill="currentColor"
          fillOpacity="0.75"
          fontSize="13"
        >
          {points[i]!.label}
        </text>
      ))}
    </svg>
  );
}
