import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CmsArticle as Article,
  CmsArticleSource as ArticleSource,
} from '../../../generated/prisma';
import type { Existing, FoundIssue } from '../common/checks';
import type { PlanSettings } from '../common/plan';
import type { ArticleProblem, SourceProblem } from '../common/problems';
import type {
  ArticleDetailDto,
  ArticleDto,
  ArticleFilterDto,
  ArticlePlanDto,
  ArticleSourceDto,
  ArticleState,
  CreateArticleSourceDto,
  RewriteArticleDto,
  SaveArticlePlanDto,
  UpdateArticleSourceDto,
  WriteArticleDto,
} from '../dto/articles.dto';

export const ARTICLES_SERVICE = Symbol('ARTICLES_SERVICE');
export const ARTICLES_REPOSITORY = Symbol('ARTICLES_REPOSITORY');

export interface IArticlesService {
  plan(): Promise<ArticlePlanDto>;
  savePlan(dto: SaveArticlePlanDto): Promise<ArticlePlanDto>;
  sources(q: ListQuery<PaginationQueryDto>): Promise<Paginated<ArticleSourceDto>>;
  addSource(dto: CreateArticleSourceDto): Promise<ArticleSourceDto>;
  updateSource(id: string, dto: UpdateArticleSourceDto): Promise<ArticleSourceDto>;
  removeSource(id: string): Promise<void>;
  readSource(id: string): Promise<ArticleSourceDto>;
  list(q: ListQuery<ArticleFilterDto>): Promise<Paginated<ArticleDto>>;
  get(id: string): Promise<ArticleDetailDto>;
  /** Asks for one now, about a topic or the next idea. */
  write(dto: WriteArticleDto): Promise<ArticleDto>;
  rewrite(id: string, dto: RewriteArticleDto): Promise<ArticleDto>;
  publish(id: string): Promise<ArticleDto>;
  reject(id: string): Promise<ArticleDto>;
}

export interface Named {
  id: string;
  name: string;
}
export interface PlanRow extends PlanSettings {
  category: Named | null;
  categoryEn: Named | null;
  author: Named | null;
  /** Those picked, by name. */
  pages: { id: string; title: string; locale: string }[];
}

export interface ArticleRow extends Article {
  source: { name: string } | null;
  post: {
    id: string;
    title: string;
    status: string;
    publishedAt: Date | null;
    translations: { id: string; status: string }[];
  } | null;
}

/** What an article is about, as it is kept on it. */
export interface IdeaFields {
  origin: Article['origin'];
  sourceId: string | null;
  ideaKey: string | null;
  ideaTitle: string | null;
  ideaUrl: string | null;
}

export interface Person {
  id: string;
  email: string;
  locale: string;
}

export interface IArticlesRepository {
  /** The plan saved, or the usual one. */
  plan(): Promise<PlanRow>;
  savePlan(plan: PlanSettings): Promise<void>;
  /** Whether these are what the plan may name: a category in the language, someone on the staff. */
  categoryIn(id: string, locale: string): Promise<boolean>;
  isStaff(userId: string): Promise<boolean>;
  arePages(ids: readonly string[]): Promise<boolean>;

  sourcesPage(q: { skip: number; take: number }): Promise<{ rows: ArticleSource[]; total: number }>;
  activeSources(): Promise<ArticleSource[]>;
  source(id: string): Promise<ArticleSource | null>;
  addSource(
    data: Pick<ArticleSource, 'kind' | 'name' | 'url'> & { topics: string[] },
  ): Promise<ArticleSource>;
  updateSource(
    id: string,
    data: Partial<
      Omit<ArticleSource, 'id' | 'kind' | 'createdAt' | 'updatedAt' | 'topics' | 'skipped'>
    > & { topics?: string[]; skipped?: string[] },
  ): Promise<ArticleSource>;
  removeSource(id: string): Promise<void>;
  sourceRead(
    id: string,
    data: { at: Date; ideas: number; problem: SourceProblem | null; skipped: string[] },
  ): Promise<void>;

  findPage(q: {
    state?: ArticleState;
    search?: string;
    skip: number;
    take: number;
  }): Promise<{ rows: ArticleRow[]; total: number }>;
  find(id: string): Promise<ArticleRow | null>;
  ask(data: { topic: string | null; at: Date }): Promise<{ id: string }>;
  /** The article of a place in the plan; null when it was there already. */
  askPlanned(day: string, slot: number, at: Date): Promise<string | null>;
  slots(day: string): Promise<number[]>;
  /** How many times one was asked for since. */
  asksSince(since: Date): Promise<number>;
  /** Written again: only one in the state it was seen in. False when it no longer is. */
  askAgain(
    id: string,
    seen: Pick<Article, 'status' | 'askedAt'>,
    note: string | null,
    at: Date,
  ): Promise<boolean>;
  /** Takes an article to write; null when it is written, or being written since `stale`. */
  claim(id: string, at: Date, stale: Date): Promise<ArticleRow | null>;
  release(id: string): Promise<void>;
  /** Keeps what it is about; false when another article took the idea first. */
  reserve(id: string, idea: IdeaFields): Promise<boolean>;
  written(id: string, data: { postId: string; issues: FoundIssue[] }): Promise<void>;
  /** Ends it with its reason: what it was about is given back unless `keepIdea`. */
  failed(
    id: string,
    problem: ArticleProblem,
    o: { hasPost: boolean; keepIdea: boolean },
  ): Promise<void>;
  /** Asked for and not done: to be put in the queue again, or given up. */
  unfinished(): Promise<Pick<Article, 'id' | 'askedAt' | 'claimedAt'>[]>;
  /** Whether another of the day's failed before it: people were told then. */
  failedToday(day: Date, exceptId: string): Promise<boolean>;

  usedKeys(keys: readonly string[]): Promise<Set<string>>;
  /** When each source, and the site's own pages (`site`), last gave an idea. */
  lastUsed(): Promise<Map<string, Date>>;
  /** The pages picked, in a language (one's translation for it): all, or those no article is of. */
  pages(picked: readonly string[], q: { locale: string; unused: boolean }): Promise<string[]>;
  /** The posts there are, the newest first: what a new one must not repeat. */
  existing(locale: string, exceptId: string | null): Promise<Existing[]>;
  /** The photos of a page or a post (`pages:<id>`), each with how many posts show it above. */
  pictures(ref: string): Promise<{ id: string; uses: number }[]>;
  /** People of the staff who hold all of these keys. */
  holders(keys: readonly string[]): Promise<Person[]>;
}
