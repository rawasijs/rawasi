import type { ArticlePlan, SaveArticlePlan } from '@starter/api-types';

/** What of the plan is saved; the rest is what the API says of it. */
export const planBody = (p: ArticlePlan): SaveArticlePlan => ({
  mode: p.mode,
  days: p.days,
  hour: p.hour,
  perDay: p.perDay,
  language: p.language,
  length: p.length,
  instructions: p.instructions,
  never: p.never,
  tags: p.tags,
  pageIds: p.pageIds,
  categoryId: p.categoryId,
  categoryEnId: p.categoryEnId,
  authorId: p.authorId,
});

/** A list typed a line each. */
export const linesOf = (text: string): string[] => [
  ...new Set(
    text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
  ),
];
