import { outlineOf, parseInline, videoEmbedUrl, type InlineNode } from '@rawasi/cms';
import type { Block, MediaRef } from '@starter/api-types';
import { Fragment, type ReactNode } from 'react';
import { useStrings } from '../lib/i18n';
import { ContentLink } from './ContentLink';
import { StudioTools } from './StudioTools';
import { useEditing, useOpens } from './useStudio';

function nodes(list: readonly InlineNode[]): ReactNode[] {
  return list.map((node, i) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={i}>{node.text}</Fragment>;
      case 'break':
        return <br key={i} />;
      case 'bold':
        return <strong key={i}>{nodes(node.children)}</strong>;
      case 'italic':
        return <em key={i}>{nodes(node.children)}</em>;
      case 'link':
        return (
          <ContentLink key={i} href={node.href}>
            {nodes(node.children)}
          </ContentLink>
        );
    }
  });
}

/** A line with its formatting (`**bold**`, `*italic*`, `[a link](/about)`), never as HTML. */
export function Inline({ text }: { text: string }) {
  return <>{nodes(parseInline(text))}</>;
}

function CallButton({ href, label }: { href: string; label: string }) {
  if (!useOpens(href)) return null;
  return (
    <p className="cta">
      <ContentLink href={href} className="button">
        {label}
      </ContentLink>
    </p>
  );
}

/** The anchor of each heading, by the block's place: the ids the table of contents links to. */
function headingIds(blocks: readonly Block[]): Map<number, string> {
  const outline = outlineOf(blocks);
  const places = blocks.flatMap((b, i) => (b.type === 'heading' ? [i] : []));
  return new Map(
    places.flatMap((place, k) => {
      const heading = outline[k];
      return heading ? [[place, heading.id] as const] : [];
    }),
  );
}

/**
 * A page's or a post's body, block by block, in the prose styles (`.prose`). Images come from the
 * entry's `media` (one missing is left out); videos only from YouTube or Vimeo.
 */
export function Blocks({
  blocks,
  media,
  from,
}: {
  blocks: readonly Block[];
  media: readonly MediaRef[];
  /** In the studio, the place of the first one in the whole body: each can be chosen there. */
  from?: number;
}) {
  const selected = useEditing()?.selected;
  const words = useStrings();
  const ids = headingIds(blocks);
  const images = new Map(media.map((m) => [m.id, m]));
  const draw = (block: Block, i: number) => {
    switch (block.type) {
      case 'heading': {
        const Heading = `h${block.level}` as const;
        return (
          <Heading key={i} id={ids.get(i)}>
            {block.text}
          </Heading>
        );
      }
      case 'paragraph':
        return (
          <p key={i}>
            <Inline text={block.text} />
          </p>
        );
      case 'list': {
        const List = block.style === 'number' ? 'ol' : 'ul';
        return (
          <List key={i}>
            {block.items.map((item, j) => (
              <li key={j}>
                <Inline text={item} />
              </li>
            ))}
          </List>
        );
      }
      case 'quote':
        return (
          <figure key={i} className="quote">
            <blockquote>
              <p>
                <Inline text={block.text} />
              </p>
            </blockquote>
            {block.cite && (
              <figcaption>
                <cite>{block.cite}</cite>
              </figcaption>
            )}
          </figure>
        );
      case 'image': {
        const image = images.get(block.mediaId);
        if (!image) return null;
        return (
          <figure key={i}>
            <img
              src={image.url}
              alt={block.alt ?? image.alt}
              width={image.width ?? undefined}
              height={image.height ?? undefined}
              loading="lazy"
              decoding="async"
            />
            {block.caption && <figcaption>{block.caption}</figcaption>}
          </figure>
        );
      }
      case 'video': {
        const src = videoEmbedUrl(block.url);
        if (!src) return null;
        return (
          <figure key={i}>
            <div className="video">
              <iframe
                src={src}
                title={block.caption ?? words.blocks.video}
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            {block.caption && <figcaption>{block.caption}</figcaption>}
          </figure>
        );
      }
      case 'button':
        return <CallButton key={i} href={block.href} label={block.label} />;
      case 'divider':
        return <hr key={i} />;
      case 'faq':
        return (
          <div key={i} className="faq">
            {block.items.map((item, j) => (
              <details key={j}>
                <summary>{item.question}</summary>
                <div>
                  <Inline text={item.answer} />
                </div>
              </details>
            ))}
          </div>
        );
      // Full-width parts are drawn by `Sections`.
      case 'section':
        return null;
    }
  };
  return (
    <div className="prose">
      {blocks.map((block, i) =>
        from === undefined ? (
          draw(block, i)
        ) : (
          <div
            key={i}
            data-block={from + i}
            className={`studio-part ${selected === from + i ? 'studio-selected' : ''}`}
          >
            <StudioTools index={from + i} hide={false} />
            {draw(block, i)}
          </div>
        ),
      )}
    </div>
  );
}
