import { useEffect, useRef, type ElementType, type ReactNode } from 'react';
import type { MediaPoint } from '@rawasi/cms';
import { ContentLink } from '../ContentLink';
import { useEditing, useOpens } from '../useStudio';
import { COLUMN, cropAt, str, useSection, type Data } from './data';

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
  const studio = useEditing();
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
  const studio = useEditing();
  if (!studio && !str(data, 'title') && !str(data, 'accent')) return null;
  return (
    <Level className={`font-display leading-[1.25] font-bold text-balance text-ink ${className}`}>
      <Words at={`${at}title`} hint="…">
        {str(data, 'title')}
      </Words>{' '}
      <Words at={`${at}accent`} className="text-accent">
        {str(data, 'accent')}
      </Words>
    </Level>
  );
}

/** The section's button, when it has words and somewhere to go. */
export function Button({ data }: { data: Data }) {
  const label = str(data, 'button');
  const href = str(data, 'href');
  const opens = useOpens(href);
  if (!label || !href || !opens) return null;
  return (
    <ContentLink
      href={href}
      className="inline-flex min-h-12 items-center rounded-control bg-accent-fill px-7 text-lg font-semibold text-on-accent hover:opacity-90"
    >
      {label}
    </ContentLink>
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
      decoding="async"
      style={cropAt(at)}
      className={`object-cover ${className}`}
    />
  );
}

export function Column({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${COLUMN} ${className}`}>{children}</div>;
}
