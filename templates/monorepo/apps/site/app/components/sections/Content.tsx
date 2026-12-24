import type { ReactNode } from 'react';
import { useStrings } from '../../lib/i18n';
import { useLinkTo } from '../../lib/links';
import { iconName } from '../../lib/site';
import { ContentLink } from '../ContentLink';
import { Icon } from '../Icon';
import { PostGrid } from '../PostCard';
import { Film, SHADE } from './Film';
import { items, point, str, useSection, type Data, type SectionProps } from './data';
import { Button, Column, Heading, Photo, Words } from './parts';

/** The card itself a link, when it has somewhere to go. */
function Linked({
  data,
  className,
  children,
}: {
  data: Data;
  className: string;
  children: ReactNode;
}) {
  const href = str(data, 'href');
  return useLinkTo(href) ? (
    <ContentLink href={href} className={className}>
      {children}
    </ContentLink>
  ) : (
    <div className={className}>{children}</div>
  );
}

export function Numbers({ data }: SectionProps) {
  return (
    <Column>
      <Heading data={data} />
      <ul className="mt-10 grid grid-cols-2 border-y border-line-strong first:mt-0 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
        {items(data).map((n, i) => (
          <li
            key={i}
            className="border-line-strong px-5 py-9 max-lg:odd:ps-0 max-lg:even:border-s max-lg:nth-[n+3]:border-t lg:py-12 lg:ps-8 lg:not-first:border-s lg:first:ps-0"
          >
            <Words
              as="span"
              at={`items.${i}.value`}
              hint="0"
              className="block font-display text-6xl leading-none font-bold text-accent tabular-nums lg:text-8xl"
            >
              {str(n, 'value')}
            </Words>
            <Words
              as="span"
              at={`items.${i}.label`}
              hint="…"
              className="mt-4 block text-muted lg:text-lg"
            >
              {str(n, 'label')}
            </Words>
          </li>
        ))}
      </ul>
    </Column>
  );
}

export function Cards({ data }: SectionProps) {
  const photos = str(data, 'look') !== 'icons';
  return (
    <Column>
      <Heading data={data} />
      <ul className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-5 first:mt-0">
        {items(data).map((card, i) => (
          <li key={i}>
            {photos ? (
              <Linked
                data={card}
                className="ground-dark group relative flex aspect-[4/5] items-end overflow-hidden rounded-picture"
              >
                <Photo
                  at={point(card)}
                  className="absolute inset-0 size-full transition-transform duration-500 motion-safe:group-hover:scale-105"
                />
                <span className="relative block w-full bg-linear-to-t from-black/90 to-transparent p-5 pt-20">
                  <CardWords card={card} i={i} />
                </span>
              </Linked>
            ) : (
              <Linked
                data={card}
                className="block h-full rounded-card border border-line bg-surface p-6"
              >
                <span className="mb-5 flex size-12 items-center justify-center rounded-control bg-brand-soft text-brand">
                  <Icon name={iconName(str(card, 'icon'))} size={24} />
                </span>
                <CardWords card={card} i={i} />
              </Linked>
            )}
          </li>
        ))}
      </ul>
    </Column>
  );
}

const CardWords = ({ card, i }: { card: Data; i: number }) => (
  <>
    <Words
      as="h3"
      at={`items.${i}.title`}
      hint="…"
      className="block font-display text-xl font-semibold text-ink"
    >
      {str(card, 'title')}
    </Words>
    <Words as="p" at={`items.${i}.text`} className="mt-1.5 text-muted">
      {str(card, 'text')}
    </Words>
  </>
);

export function Split({ data }: SectionProps) {
  return (
    <Column className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="flex flex-col items-start gap-5">
        <Heading data={data} />
        <Words as="p" at="text" className="text-lg leading-relaxed whitespace-pre-line text-muted">
          {str(data, 'text')}
        </Words>
        <Button data={data} />
      </div>
      <Photo
        at={point(data)}
        className={`aspect-[4/3] w-full rounded-picture lg:aspect-square ${str(data, 'side') === 'start' ? 'lg:order-first' : ''}`}
      />
    </Column>
  );
}

export function Compare({ data }: SectionProps) {
  const words = useStrings().sections;
  return (
    <Column>
      <Heading data={data} />
      <dl className="mt-10 border-t-2 border-ink first:mt-0">
        {items(data).map((row, i) => (
          <div
            key={i}
            className="grid gap-1.5 border-b border-line-strong py-5 md:grid-cols-[1fr_1.2fr] md:items-baseline md:gap-10"
          >
            <dt className="text-lg text-muted line-through decoration-1">
              <span className="sr-only">{words.before}: </span>
              <Words at={`items.${i}.before`} hint="…">
                {str(row, 'before')}
              </Words>
            </dt>
            <dd className="font-display text-xl font-semibold text-ink lg:text-2xl">
              <span className="sr-only">{words.after}: </span>
              <Words at={`items.${i}.after`} hint="…">
                {str(row, 'after')}
              </Words>
            </dd>
          </div>
        ))}
      </dl>
    </Column>
  );
}

export function Questions({ data }: SectionProps) {
  return (
    <Column className="max-w-4xl">
      <Heading data={data} />
      <div className="mt-8 border-t border-line-strong first:mt-0">
        {items(data).map((q, i) => (
          <details key={i} className="group border-b border-line-strong" open={i === 0}>
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
              <Words at={`items.${i}.question`} hint="…">
                {str(q, 'question')}
              </Words>
              <Icon
                name="down"
                className="text-accent transition-transform group-open:rotate-180"
              />
            </summary>
            <Words
              as="p"
              at={`items.${i}.answer`}
              hint="…"
              className="pb-5 whitespace-pre-line text-muted"
            >
              {str(q, 'answer')}
            </Words>
          </details>
        ))}
      </div>
    </Column>
  );
}

export function Logos({ data }: SectionProps) {
  const { media } = useSection();
  return (
    <Column>
      <Heading data={data} className="text-2xl" />
      <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-12 gap-y-8 first:mt-0">
        {items(data).map((logo, i) => {
          const file = media.get(point(logo)?.id ?? '');
          return (
            <li key={i}>
              <Linked data={logo} className="block">
                {file ? (
                  <img
                    src={file.url}
                    alt={str(logo, 'title')}
                    loading="lazy"
                    className="h-12 w-auto max-w-40 object-contain"
                  />
                ) : (
                  <span className="text-muted">{str(logo, 'title') || '…'}</span>
                )}
              </Linked>
            </li>
          );
        })}
      </ul>
    </Column>
  );
}

/** The latest posts: the page that shows it asks for them. */
export function Posts({ data }: SectionProps) {
  const { posts } = useSection();
  return (
    <Column>
      <Heading data={data} className="mb-8 text-3xl" />
      <PostGrid posts={[...posts]} />
    </Column>
  );
}

export function Plans({ data }: SectionProps) {
  const words = useStrings().sections;
  return (
    <Column>
      <Heading data={data} />
      <ul className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-5 first:mt-0">
        {items(data).map((plan, i) => {
          const best = plan.best === true;
          return (
            <li
              key={i}
              className={`flex flex-col items-start gap-5 rounded-picture border p-7 ${best ? 'ground-brand border-transparent' : 'border-line bg-surface'}`}
            >
              <h3 className="font-display text-xl font-semibold text-ink">
                <Words at={`items.${i}.title`} hint="…">
                  {str(plan, 'title')}
                </Words>
                {best && (
                  <span className="ms-3 rounded-full bg-accent-fill px-3 py-1 font-sans text-sm text-on-accent">
                    {words.best}
                  </span>
                )}
              </h3>
              <p className="text-muted">
                <Words
                  at={`items.${i}.price`}
                  hint="0"
                  className="font-display text-5xl font-bold text-ink tabular-nums"
                >
                  {str(plan, 'price')}
                </Words>{' '}
                <Words at={`items.${i}.per`}>{str(plan, 'per')}</Words>
              </p>
              <ul className="flex-1 space-y-2">
                {str(plan, 'points')
                  .split('\n')
                  .filter((line) => line.trim())
                  .map((line, j) => (
                    <li key={j} className="flex gap-2.5 text-ink">
                      <Icon name="check" className="mt-0.5 text-accent" />
                      {line}
                    </li>
                  ))}
              </ul>
              <Button data={plan} />
            </li>
          );
        })}
      </ul>
      <Words as="p" at="note" className="mt-5 text-sm text-muted">
        {str(data, 'note')}
      </Words>
    </Column>
  );
}

/** The last word: a line, and the button the page was leading to. */
export function Action({ data }: SectionProps) {
  const at = point(data);
  return (
    <div className="relative overflow-hidden">
      {at && <Film at={at} />}
      {at && <div className={SHADE} />}
      <Column className="relative flex min-h-[60svh] flex-col items-start justify-center gap-5 py-24">
        <Heading data={data} className="max-w-2xl text-[clamp(2.2rem,5.2vw,3.8rem)]" />
        <Words as="p" at="text" className="max-w-lg text-lg text-muted sm:text-xl">
          {str(data, 'text')}
        </Words>
        <Button data={data} />
      </Column>
    </div>
  );
}
