import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Film, FilmsButton, SHADE } from './Film';
import { items, point, str, type Data, type SectionProps } from './data';
import { Button, Column, Heading, Photo, Words } from './parts';

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Calls back once a frame while the page scrolls or changes size, and once now. */
function useScrolled(onScroll: () => void) {
  const latest = useRef(onScroll);
  useEffect(() => {
    latest.current = onScroll;
  });
  useEffect(() => {
    let frame = 0;
    const ask = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        latest.current();
      });
    };
    ask();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
    };
  }, []);
}

/** The words over a film: a small line, the title, the text and the button. */
function Over({ data, at = '', first }: { data: Data; at?: string; first: boolean }) {
  return (
    <div className="flex max-w-[36rem] flex-col items-start gap-5">
      <Words as="p" at={`${at}lead`} className="font-semibold text-accent">
        {str(data, 'lead')}
      </Words>
      <Heading
        data={data}
        at={at}
        level={first ? 'h1' : 'h2'}
        className="text-[clamp(2.2rem,5.6vw,4.2rem)]"
      />
      <Words
        as="p"
        at={`${at}text`}
        className="max-w-md text-lg leading-relaxed text-white/90 sm:text-xl"
      >
        {str(data, 'text')}
      </Words>
      <Button data={data} />
    </div>
  );
}

function Scene({
  data,
  at,
  on,
  first,
  eager,
  children,
}: {
  data: Data;
  at: string;
  on: boolean;
  first: boolean;
  eager: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={`ground-dark relative h-svh overflow-hidden transition-opacity duration-500 pinned:absolute pinned:inset-0 ${on ? '' : 'pinned:invisible pinned:opacity-0'}`}
    >
      <Film at={point(data)} on={on} eager={eager} />
      <div className={SHADE} />
      <Column className="relative flex h-full items-end pb-28 lg:items-center lg:pb-0">
        <Over data={data} at={at} first={first} />
      </Column>
      {children}
    </div>
  );
}

const PACE = { quick: 60, normal: 100, calm: 150 } as const;

/**
 * Films pinned to the screen that change as the page is scrolled, a bar for each. Where nothing may
 * pin (no script, less motion asked for, a very low window) they follow one another down the page.
 */
export function Scenes({ data, first }: SectionProps & { first: boolean }) {
  const list = items(data);
  const section = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const pace = PACE[str(data, 'pace') as keyof typeof PACE] ?? PACE.normal;

  useScrolled(() => {
    const el = section.current;
    if (!el || list.length === 0) return;
    const { top, height } = el.getBoundingClientRect();
    const p = clamp(-top / Math.max(1, height - window.innerHeight)) * list.length;
    setActive(Math.min(list.length - 1, Math.floor(p)));
    bars.current.forEach((bar, i) => {
      if (bar) bar.style.scale = `${clamp(p - i)} 1`;
    });
  });

  const tall = list.length > 1 ? 100 + list.length * pace : 100;
  return (
    <div
      ref={section}
      style={{ '--tall': `${tall}svh` } as CSSProperties}
      className="relative pinned:h-(--tall)"
    >
      <div className="pinned:sticky pinned:top-0 pinned:h-svh pinned:overflow-hidden">
        {list.map((scene, i) => (
          <Scene
            key={i}
            data={scene}
            at={`items.${i}.`}
            on={active === i}
            first={first && i === 0}
            eager={first && i === 0}
          />
        ))}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden pinned:block">
          <Column className="flex items-center gap-4 pb-7">
            {list.length > 1 && (
              <div aria-hidden="true" className="flex flex-1 gap-2">
                {list.map((_, i) => (
                  <span
                    key={i}
                    className="h-[3px] max-w-24 flex-1 overflow-hidden rounded-full bg-white/30"
                  >
                    <span
                      ref={(el) => {
                        bars.current[i] = el;
                      }}
                      className="block h-full bg-(--accent-dark) ltr:origin-left rtl:origin-right"
                      style={{ scale: '0 1' }}
                    />
                  </span>
                ))}
              </div>
            )}
            <FilmsButton className="pointer-events-auto ms-auto" />
          </Column>
        </div>
      </div>
    </div>
  );
}

/** One film across the screen with a line of the story over it. */
export function FilmBand({ data, first }: SectionProps & { first: boolean }) {
  return (
    <div className="relative h-svh max-h-[900px] min-h-[460px] overflow-hidden">
      <Film at={point(data)} loop={data.loop !== false} eager={first} />
      <div className={SHADE} />
      <Column className="relative flex h-full items-end pb-24 lg:items-center lg:pb-0">
        <Over data={data} first={first} />
      </Column>
      <FilmsButton className="absolute end-5 bottom-6 sm:end-8" />
    </div>
  );
}

/** Steps read one by one beside a picture that stays and changes with them. */
export function Steps({ data }: SectionProps) {
  const list = items(data);
  const steps = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState(0);
  useScrolled(() => {
    const middle = window.innerHeight * 0.55;
    let at = 0;
    steps.current.forEach((el, i) => {
      if (el && el.getBoundingClientRect().top < middle) at = i;
    });
    setActive(Math.min(at, Math.max(0, list.length - 1)));
  });
  return (
    <Column>
      <Heading data={data} />
      <div className="mt-10 grid gap-12 lg:mt-0 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <ol>
          {list.map((step, i) => (
            <li
              key={i}
              ref={(el) => {
                steps.current[i] = el;
              }}
              className={`border-s-2 py-6 ps-7 transition-[opacity,border-color] duration-500 lg:flex lg:min-h-[68svh] lg:flex-col lg:justify-center ${active === i ? 'border-accent' : 'border-line-strong lg:pinned:opacity-45'}`}
            >
              <Words
                as="h3"
                at={`items.${i}.title`}
                hint="…"
                className="font-display text-2xl font-bold text-ink lg:text-[2.1rem]"
              >
                {str(step, 'title')}
              </Words>
              <Words
                as="p"
                at={`items.${i}.text`}
                className="mt-3 max-w-lg text-lg leading-relaxed text-muted"
              >
                {str(step, 'text')}
              </Words>
              <Photo
                at={point(step)}
                className="mt-5 aspect-[4/3] w-full rounded-picture lg:hidden"
              />
            </li>
          ))}
        </ol>
        <div className="hidden lg:block">
          <div className="sticky top-[14svh] h-[72svh] overflow-hidden rounded-picture">
            {list.map((step, i) => (
              <Photo
                key={i}
                at={point(step)}
                className={`absolute inset-0 size-full transition-opacity duration-500 ${active === i ? '' : 'opacity-0'}`}
              />
            ))}
          </div>
        </div>
      </div>
    </Column>
  );
}
