import type { AiTool } from '@rawasi/ai';
import { validateBlocks, type Block } from '@rawasi/cms';
import { truncateText } from '@rawasi/shared';
import { SECTIONS } from '../../cms/common/sections';
import { cleanTags } from '../../cms/common/content';
import { TAG_MAX_LENGTH } from '../../cms/common/cms.constants';
import type { Draft } from './checks';

const text = (description: string) => ({ type: 'string', description });

/** The one thing the model can do: hand its article over. What it holds is checked by the API. */
export const SAVE_ARTICLE: AiTool = {
  name: 'save_article',
  description: 'Hands the finished article over. Call it once, with the whole article.',
  inputSchema: {
    type: 'object',
    properties: {
      title: text('The article’s title'),
      summary: text('One or two sentences for its card'),
      seoTitle: text('The title for search results'),
      seoDescription: text('The description for search results: 90 to 155 characters'),
      tags: { type: 'array', items: { type: 'string' }, description: 'Two to four short tags' },
      body: {
        type: 'array',
        description: 'The article, part by part',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['heading', 'paragraph', 'list', 'faq'] },
            text: text('Of a heading or a paragraph'),
            level: { type: 'integer', enum: [2, 3], description: 'Of a heading' },
            ordered: { type: 'boolean', description: 'A list of steps in order' },
            items: { type: 'array', items: { type: 'string' }, description: 'Of a list' },
            questions: {
              type: 'array',
              description: 'Of a faq',
              items: {
                type: 'object',
                properties: { question: text('Asked'), answer: text('Answered') },
                required: ['question', 'answer'],
              },
            },
          },
          required: ['type'],
        },
      },
    },
    required: ['title', 'summary', 'seoTitle', 'seoDescription', 'tags', 'body'],
  },
};

const TITLE_MAX = 150;
const SUMMARY_MAX = 400;
const MOST_TAGS = 4;

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const said = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** An Arabic address as people read it: what the model is shown, and shorter. */
export function readable(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}
/** The same address, whichever way it was written. */
const encoded = (path: string) => encodeURI(readable(path));

/** Keeps the links it was given and makes any other plain words, an address typed bare removed. */
export function onlyLinks(words: string, allowed: ReadonlySet<string>, siteUrl: string): string {
  const kept: string[] = [];
  const base = siteUrl.replace(/\/+$/, '');
  return words
    .replace(/!?\[([^\]\n]*)\]\(([^)\s]*)\)/g, (_, label: string, to: string) => {
      const path = encoded(to.startsWith(`${base}/`) ? to.slice(base.length) : to);
      if (!allowed.has(path)) return label;
      kept.push(`[${label}](${path})`);
      return `\uE000${kept.length - 1}\uE000`;
    })
    .replace(/(?:https?:\/\/|www\.)[^\s)]+/gi, '')
    .replace(/\uE000(\d+)\uE000/g, (_, i: string) => kept[Number(i)]!);
}

/** What the model handed over as a draft, or null when it is no article. */
export function readDraft(
  input: Record<string, unknown>,
  o: { allowed: ReadonlySet<string>; siteUrl: string },
): { draft: Draft; valid: boolean } | null {
  // No NUL reaches the database, and nothing written stands for a link that was not kept.
  const clean = (v: unknown) =>
    onlyLinks(said(v).replaceAll(/[\0\uE000]/g, ''), o.allowed, o.siteUrl).trim();
  const bare = (v: unknown) => clean(v).replace(/\[([^\]]*)\]\([^)]*\)|\*\*/g, '$1');
  const raw = list(input.body).flatMap((part): unknown[] => {
    const b = record(part);
    const words = clean(b.text);
    if (b.type === 'heading')
      return words ? [{ type: 'heading', level: b.level === 3 ? 3 : 2, text: bare(b.text) }] : [];
    if (b.type === 'paragraph') return words ? [{ type: 'paragraph', text: words }] : [];
    if (b.type === 'list') {
      const items = list(b.items).map(clean).filter(Boolean);
      return items.length
        ? [{ type: 'list', style: b.ordered === true ? 'number' : 'bullet', items }]
        : [];
    }
    if (b.type === 'faq') {
      const items = list(b.questions)
        .map(record)
        .map((q) => ({ question: bare(q.question), answer: clean(q.answer) }))
        .filter((q) => q.question && q.answer);
      return items.length ? [{ type: 'faq', items }] : [];
    }
    return [];
  });
  const whole = validateBlocks(raw, SECTIONS);
  const valid = whole.errors.length === 0;
  // Only what is right is kept: the rest is told to whoever reads it.
  const blocks: Block[] = valid
    ? whole.blocks
    : raw.flatMap((b) => {
        const one = validateBlocks([b], SECTIONS);
        return one.errors.length === 0 ? one.blocks : [];
      });
  const title = truncateText(bare(input.title), TITLE_MAX);
  if (!title || blocks.length === 0) return null;
  return {
    valid,
    draft: {
      title,
      summary: truncateText(bare(input.summary), SUMMARY_MAX),
      seoTitle: truncateText(bare(input.seoTitle), 100),
      seoDescription: truncateText(bare(input.seoDescription), 200),
      tags: cleanTags(list(input.tags).map(bare))
        .filter((t) => t.length <= TAG_MAX_LENGTH)
        .slice(0, MOST_TAGS),
      blocks,
    },
  };
}
