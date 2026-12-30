import { defineJob } from '@rawasi/nest-jobs';

/** Every hour: the day's articles that are due are asked for, and those left halfway taken up. */
export const PLAN_ARTICLES = defineJob<Record<string, never>>('plan-articles');

export interface WriteArticleData {
  articleId: string;
}
/** Writes one article into a post: safe to run twice (the article's id is its post's). */
export const WRITE_ARTICLE = defineJob<WriteArticleData>('write-article', {
  attempts: 3,
  backoffMs: 120_000,
});

export interface ReadArticleSourceData {
  sourceId: string;
}
/** Reads a source the moment it is added or changed, so what is wrong with it is seen at once. */
export const READ_ARTICLE_SOURCE = defineJob<ReadArticleSourceData>('read-article-source', {
  attempts: 1,
});
