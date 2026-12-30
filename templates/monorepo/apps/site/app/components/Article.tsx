import { outlineOf } from '@rawasi/cms';
import type { MediaRef, PostCard, PublicPage, PublicPost } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { useId } from 'react';
import { Link } from 'react-router';
import { t, useStrings } from '../lib/i18n';
import { COLUMN, NARROW } from '../lib/ui';
import { Blocks } from './Blocks';
import { PostGrid, PostMeta } from './PostCard';
import { Sections } from './sections';
import { hasSections, opensWithTitle } from './sections/kinds';

/** An entry's cover, the width of the text. */
function Cover({ image }: { image: MediaRef }) {
  return (
    <figure className="mt-8">
      <img
        src={image.url}
        alt={image.alt}
        width={image.width ?? undefined}
        height={image.height ?? undefined}
        fetchPriority="high"
        className="w-full rounded-card bg-sunken object-cover"
      />
    </figure>
  );
}

/** The headings of a long post, linked to: shown from three headings on. */
function Contents({ post }: { post: PublicPost }) {
  const words = useStrings();
  const id = useId();
  const outline = outlineOf(post.blocks);
  if (outline.length < 3) return null;
  const indent = { 2: '', 3: 'ps-4', 4: 'ps-8' } as const;
  return (
    <nav aria-labelledby={id} className="mt-8 rounded-card border border-line bg-sunken p-5">
      <h2 id={id} className="font-display text-base font-semibold text-ink">
        {words.blog.contents}
      </h2>
      <ol className="mt-3 space-y-1">
        {outline.map((h) => (
          <li key={h.id} className={indent[h.level]}>
            <a
              href={`#${h.id}`}
              className="inline-block py-1 text-ink-2 hover:text-brand hover:underline"
            >
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * A page of the site. One built from sections is theirs from edge to edge (its title is for lists
 * and search); one of plain blocks has its title, the line under it and its cover above them.
 */
export function PageArticle({
  page,
  posts,
}: {
  /** Without an `id`, one that is still being written. */
  page: Pick<PublicPage, 'title' | 'summary' | 'blocks' | 'media' | 'cover'> &
    Partial<Pick<PublicPage, 'id' | 'forms'>>;
  /** For a section that shows the latest posts. */
  posts?: readonly PostCard[];
}) {
  if (hasSections(page.blocks))
    return (
      <article>
        {!opensWithTitle(page.blocks) && <h1 className="sr-only">{page.title}</h1>}
        <Sections
          page={page}
          blocks={page.blocks}
          media={page.media}
          forms={page.forms}
          posts={posts}
        />
      </article>
    );
  return (
    <article className={`${NARROW} py-10 sm:py-14`}>
      <header>
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">{page.title}</h1>
        {page.summary && <p className="mt-4 text-lg text-muted">{page.summary}</p>}
      </header>
      {page.cover && <Cover image={page.cover} />}
      <div className="mt-8">
        <Blocks blocks={page.blocks} media={page.media} />
      </div>
    </article>
  );
}

/**
 * A post: its category, title, date, reading time and author, cover, contents (when long), its
 * blocks and tags, then the posts related to it.
 */
export function PostArticle({ post }: { post: PublicPost }) {
  const words = useStrings();
  const related = useId();
  return (
    <>
      <article className={`${NARROW} py-10 sm:py-14`}>
        <header>
          {post.category && (
            <Link
              to={sitePaths.category(post.locale, post.category.slug)}
              className="inline-flex min-h-9 items-center rounded-full bg-brand-soft px-3 text-sm font-semibold text-brand hover:bg-brand-wash"
            >
              {post.category.name}
            </Link>
          )}
          <h1 className="mt-4 font-display text-3xl font-bold text-ink sm:text-4xl">
            {post.title}
          </h1>
          {post.summary && <p className="mt-4 text-lg text-muted">{post.summary}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-2 text-sm text-faint">
            <PostMeta publishedAt={post.publishedAt} readingMinutes={post.readingMinutes} />
            {post.author && (
              <>
                <span aria-hidden="true">·</span>
                <span>{t(words.blog.by, { name: post.author.name })}</span>
              </>
            )}
          </div>
        </header>
        {post.cover && <Cover image={post.cover} />}
        <Contents post={post} />
        <div className="mt-8">
          <Blocks blocks={post.blocks} media={post.media} />
        </div>
        {post.tags.length > 0 && (
          <footer className="mt-10 border-t border-line pt-6">
            <h2 className="font-display text-base font-semibold text-ink">{words.blog.tags}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    to={sitePaths.tag(post.locale, tag)}
                    className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm text-ink-2 hover:border-brand hover:text-brand"
                  >
                    #{tag}
                  </Link>
                </li>
              ))}
            </ul>
          </footer>
        )}
      </article>
      {post.related.length > 0 && (
        <section aria-labelledby={related} className="border-t border-line bg-sunken">
          <div className={`${COLUMN} py-12`}>
            <h2 id={related} className="mb-6 font-display text-2xl font-bold text-ink">
              {words.blog.related}
            </h2>
            <PostGrid posts={post.related} />
          </div>
        </section>
      )}
    </>
  );
}
