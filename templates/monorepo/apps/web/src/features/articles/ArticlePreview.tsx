import type { CmsPost } from '@starter/api-types';
import { parseInline, safeHref, type InlineNode } from '@rawasi/cms';

/** A post's words as they will read on the site; its links open the site's own pages. */
export function ArticlePreview({ post }: { post: CmsPost }) {
  const words = (text: string) => <Words nodes={parseInline(text)} base={post.url} />;
  return (
    <article
      dir={post.locale === 'en' ? 'ltr' : 'rtl'}
      lang={post.locale}
      className="flex flex-col gap-3"
    >
      {post.cover && (
        <img
          src={post.cover.url}
          alt={post.cover.alt}
          className="aspect-[16/9] w-full rounded-2xl bg-sunken object-cover"
        />
      )}
      <h3 className="font-display text-[22px] leading-snug font-semibold">{post.title}</h3>
      {post.summary && <p className="text-muted">{post.summary}</p>}
      <div className="flex flex-col gap-3 leading-[1.95]">
        {post.blocks.map((b, i) => {
          switch (b.type) {
            case 'heading':
              return (
                <h4
                  key={i}
                  className={`mt-2 font-display font-semibold ${b.level === 2 ? 'text-[18px]' : 'text-[16px]'}`}
                >
                  {words(b.text)}
                </h4>
              );
            case 'paragraph':
              return <p key={i}>{words(b.text)}</p>;
            case 'list': {
              const List = b.style === 'number' ? 'ol' : 'ul';
              return (
                <List
                  key={i}
                  className={`ps-6 ${b.style === 'number' ? 'list-decimal' : 'list-disc'}`}
                >
                  {b.items.map((item, n) => (
                    <li key={n}>{words(item)}</li>
                  ))}
                </List>
              );
            }
            case 'faq':
              return (
                <dl key={i} className="flex flex-col gap-2.5 rounded-2xl bg-sunken p-4">
                  {b.items.map((item, n) => (
                    <div key={n}>
                      <dt className="font-semibold">{words(item.question)}</dt>
                      <dd>{words(item.answer)}</dd>
                    </div>
                  ))}
                </dl>
              );
            default:
              // Added by hand in the editor: seen whole there and on the site.
              return null;
          }
        })}
      </div>
    </article>
  );
}

const Words = ({ nodes, base }: { nodes: InlineNode[]; base: string }) =>
  nodes.map((node, i) => {
    if (node.type === 'text') return node.text;
    if (node.type === 'break') return <br key={i} />;
    const inside = <Words nodes={node.children} base={base} />;
    if (node.type === 'bold') return <strong key={i}>{inside}</strong>;
    if (node.type === 'italic') return <em key={i}>{inside}</em>;
    const href = safeHref(node.href);
    return href && URL.canParse(href, base) ? (
      <a
        key={i}
        href={new URL(href, base).href}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-brand underline"
      >
        {inside}
      </a>
    ) : (
      <span key={i}>{inside}</span>
    );
  });
