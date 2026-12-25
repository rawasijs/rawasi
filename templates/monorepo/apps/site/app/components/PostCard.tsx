import { formatDate } from '@rawasi/shared';
import type { PostCard as Card } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { Link } from 'react-router';
import { plural, useLocale, useStrings } from '../lib/i18n';

/** When a post was published and how long it reads: «16 ديسمبر 2026 · 3 دقائق قراءة». */
export function PostMeta({
  publishedAt,
  readingMinutes,
  className = '',
}: {
  publishedAt: string | null;
  readingMinutes: number;
  className?: string;
}) {
  const locale = useLocale();
  const words = useStrings();
  return (
    <p className={`flex flex-wrap items-center gap-x-2 text-sm text-faint ${className}`}>
      {publishedAt && (
        <>
          <time dateTime={publishedAt}>{formatDate(publishedAt, locale)}</time>
          <span aria-hidden="true">·</span>
        </>
      )}
      <span>{plural(locale, words.blog, 'minutes', readingMinutes)}</span>
    </p>
  );
}

/** A post in a list: its cover, category, title, first words, date and reading time. */
export function PostCard({ post, level = 3 }: { post: Card; level?: 2 | 3 }) {
  const href = sitePaths.post(post.locale, post.slug);
  const Title = `h${level}` as const;
  return (
    <article className="flex w-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-shadow hover:shadow-md">
      {post.cover && (
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block aspect-[16/9] bg-sunken">
          <img
            src={post.cover.url}
            alt=""
            width={post.cover.width ?? undefined}
            height={post.cover.height ?? undefined}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        </Link>
      )}
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        {post.category && (
          <Link
            to={sitePaths.category(post.locale, post.category.slug)}
            className="self-start rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand hover:bg-brand-wash"
          >
            {post.category.name}
          </Link>
        )}
        <Title className="font-display text-lg leading-title font-semibold text-ink">
          <Link to={href} className="hover:text-brand hover:underline">
            {post.title}
          </Link>
        </Title>
        {post.excerpt && <p className="line-clamp-3 text-muted">{post.excerpt}</p>}
        <PostMeta
          publishedAt={post.publishedAt}
          readingMinutes={post.readingMinutes}
          className="mt-auto pt-2"
        />
      </div>
    </article>
  );
}

/** Posts in a grid: one column on a phone, two, then three. */
export function PostGrid({ posts, level = 3 }: { posts: readonly Card[]; level?: 2 | 3 }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <li key={post.id} className="flex">
          <PostCard post={post} level={level} />
        </li>
      ))}
    </ul>
  );
}
