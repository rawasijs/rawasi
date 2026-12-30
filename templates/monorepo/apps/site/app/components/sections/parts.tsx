import { useEffect, useRef, type ElementType, type ReactNode } from 'react';
import type { MediaPoint } from '@rawasi/cms';
import { buttons, COLUMN } from '../../lib/ui';
import { ContentLink } from '../ContentLink';
import { Icon } from '../Icon';
import { useEditing, useOpens } from '../useStudio';
import { cropAt, lines, str, useSection, type Data } from './data';

/** The studio, where this section's own texts are typed over. */
function useTyping() {
  const studio = useEditing();
  return useSection().fixed ? null : studio;
}

/**
 * A text of the section. On the site, just the text (nothing when it is empty); in the studio it
 * is typed over in place, and an empty one says what it is for.
 */
export function Words({
  as: Tag = 'span',
  at,
  children,
  hint = '',
  className,
  id,
}: {
  as?: ElementType;
  /** The field, from the section's own (`title`, `items.2.text`). */
  at: string;
  children: string;
  /** Shown in the studio while it is empty. */
  hint?: string;
  className?: string;
  id?: string;
}) {
  const studio = useTyping();
  const { index, layer = 'data' } = useSection();
  const ref = useRef<HTMLElement>(null);
  const editing = studio !== null;
  // React leaves the text alone while it is typed (the caret would jump), and sets it otherwise.
  useEffect(() => {
    const el = ref.current;
    if (editing && el && el !== document.activeElement && el.textContent !== children)
      el.textContent = children;
  }, [editing, children]);
  if (!studio)
    return children ? (
      <Tag id={id} className={className}>
        {children}
      </Tag>
    ) : null;
  return (
    <Tag
      ref={ref}
      id={id}
      className={`studio-words ${className ?? ''}`}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      data-hint={hint}
      onInput={(e: { currentTarget: HTMLElement }) =>
        studio.edit(`${index}.${layer}.${at}`, e.currentTarget.textContent ?? '')
      }
    />
  );
}

/** A section's title with its end in the accent colour, and the line under it. */
export function Heading({
  data,
  at = '',
  level: Level = 'h2',
  className = 'text-[clamp(1.9rem,4.2vw,3.1rem)]',
}: {
  data: Data;
  at?: string;
  level?: 'h1' | 'h2' | 'h3';
  className?: string;
}) {
  const studio = useTyping();
  if (!studio && !str(data, 'title') && !str(data, 'accent')) return null;
  return (
    <Level className={`font-display leading-title font-bold text-balance text-ink ${className}`}>
      <Words at={`${at}title`} hint="…">
        {str(data, 'title')}
      </Words>{' '}
      <Words at={`${at}accent`} className="text-accent">
        {str(data, 'accent')}
      </Words>
    </Level>
  );
}

/** How a section opens: the small line over its title, the title, and the words under it. */
export function Head({
  data,
  level,
  size,
  className = '',
}: {
  data: Data;
  level?: 'h1' | 'h2';
  /** The title's, when it is not every section's. */
  size?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <Words as="p" at="lead" className="mb-3 font-semibold text-accent">
        {str(data, 'lead')}
      </Words>
      <Heading data={data} level={level} className={size} />
      <Words
        as="p"
        at="text"
        className="mt-5 text-lg leading-relaxed whitespace-pre-line text-muted"
      >
        {str(data, 'text')}
      </Words>
    </div>
  );
}

/** One of the section's buttons, when it has words and somewhere to go. */
export function Button({
  data,
  label = 'button',
  href = 'href',
  look = 'primary',
  className = '',
}: {
  data: Data;
  /** The fields that hold them. */
  label?: string;
  href?: string;
  look?: keyof typeof buttons;
  className?: string;
}) {
  const words = str(data, label);
  const to = str(data, href);
  const opens = useOpens(to);
  if (!words || !to || !opens) return null;
  return (
    <ContentLink href={to} className={`${buttons[look]} ${className}`}>
      {words}
    </ContentLink>
  );
}

/** A list written a line each, ticked. */
export function Points({ data, className = '' }: { data: Data; className?: string }) {
  const points = lines(data);
  if (points.length === 0) return null;
  return (
    <ul className={`space-y-2.5 ${className}`}>
      {points.map((line, i) => (
        <li key={i} className="flex gap-2.5 text-ink">
          <Icon name="check" className="mt-0.5 text-accent" />
          {line}
        </li>
      ))}
    </ul>
  );
}

/** A still picture of the library, filling its box. */
export function Photo({
  at,
  className = '',
  eager = false,
}: {
  at: MediaPoint | null;
  className?: string;
  eager?: boolean;
}) {
  const { media } = useSection();
  const file = at ? media.get(at.id) : undefined;
  if (!at || !file) return <span aria-hidden="true" className={`block bg-sunken ${className}`} />;
  return (
    <img
      src={file.poster ?? file.url}
      alt={file.alt}
      width={file.width ?? undefined}
      height={file.height ?? undefined}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      style={cropAt(at)}
      className={`object-cover ${className}`}
    />
  );
}

export function Column({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${COLUMN} ${className}`}>{children}</div>;
}
