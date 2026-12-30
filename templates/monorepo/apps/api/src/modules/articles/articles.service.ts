import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { businessInstant, businessToday, paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { textList } from '../../database/engine';
import type { CmsArticleSource as ArticleSource } from '../../generated/prisma';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { cleanTags, missing } from '../cms/common/content';
import {
  CMS_POSTS_SERVICE,
  type ICmsPostsService,
} from '../cms/posts/interfaces/posts.service.interface';
import { AiCalls } from '../ai/ai-calls';
import type {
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
} from './dto/articles.dto';
import {
  ARTICLES_REPOSITORY,
  type ArticleRow,
  type IArticlesRepository,
  type IArticlesService,
  type PlanRow,
} from './interfaces/articles.interface';
import { READ_ARTICLE_SOURCE, WRITE_ARTICLE } from './jobs/articles.jobs';
import type { FoundIssue } from './common/checks';
import { MOST_ASKED, MOST_PLANNED, nextAt, type PlanSettings } from './common/plan';
import { blockedNow, refusal, type ArticleProblem, type SourceProblem } from './common/problems';
import { assertOutside, OutsideError } from '../../common/outside';
import { ArticleWriter } from './writer';

// rawasi:feature audit
const RESOURCE = 'cms-articles';
// rawasi:end audit
/** A writing this old was left by a process that stopped: it may be asked for again. */
const STUCK_MS = 25 * 60_000;

/** The plan, the sources, and the articles written by them. */
@Injectable()
export class ArticlesService implements IArticlesService {
  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    @Inject(CMS_POSTS_SERVICE) private readonly posts: ICmsPostsService,
    private readonly writer: ArticleWriter,
    private readonly ai: AiCalls,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async plan(): Promise<ArticlePlanDto> {
    const now = this.now();
    const [row, blocked, slots] = await Promise.all([
      this.repo.plan(),
      this.blocked(),
      this.repo.slots(businessToday(now)),
    ]);
    const { category, categoryEn, author, pages } = row;
    return {
      ...settingsOf(row),
      pages,
      category,
      categoryEn,
      author,
      blocked,
      nextAt: blocked === 'off' ? null : nextAt(row, now, slots.length >= row.perDay),
      mostPerDay: MOST_PLANNED,
    };
  }

  async savePlan(dto: SaveArticlePlanDto): Promise<ArticlePlanDto> {
    if (dto.categoryId && !(await this.repo.categoryIn(dto.categoryId, 'ar')))
      throw missing('categoryId', 'Category');
    if (dto.categoryEnId && !(await this.repo.categoryIn(dto.categoryEnId, 'en')))
      throw missing('categoryEnId', 'Category');
    if (dto.authorId && !(await this.repo.isStaff(dto.authorId)))
      throw missing('authorId', 'Author');
    const pageIds = [...new Set(dto.pageIds)];
    if (!(await this.repo.arePages(pageIds))) throw missing('pageIds', 'Page');
    // rawasi:feature audit
    const before = settingsOf(await this.repo.plan());
    // rawasi:end audit
    const after: PlanSettings = {
      ...settingsOf(dto),
      days: [...dto.days].sort((a, b) => a - b),
      tags: cleanTags(dto.tags),
      never: [...new Set(dto.never)],
      pageIds,
    };
    await this.repo.savePlan(after);
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: 'plan',
      action: 'updated',
      before: { ...before },
      after: { ...after },
    });
    // rawasi:end audit
    return this.plan();
  }

  async sources(q: ListQuery<PaginationQueryDto>) {
    const { rows, total } = await this.repo.sourcesPage({
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows.map(toSource), total, q.page, q.limit);
  }

  async addSource(dto: CreateArticleSourceDto): Promise<ArticleSourceDto> {
    const made = await this.repo.addSource({
      kind: dto.kind,
      name: dto.name,
      url: dto.kind === 'link' ? await this.address(dto.url!) : null,
      topics: dto.kind === 'topics' ? [...new Set(dto.topics)] : [],
    });
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: made.id,
      action: 'created',
      after: logged(made),
    });
    // rawasi:end audit
    await this.jobs.enqueue(READ_ARTICLE_SOURCE, { sourceId: made.id });
    return toSource(made);
  }

  async updateSource(id: string, dto: UpdateArticleSourceDto): Promise<ArticleSourceDto> {
    const before = await this.sourceRow(id);
    const url =
      before.kind === 'link' && dto.url !== undefined ? await this.address(dto.url) : before.url;
    const topics =
      before.kind === 'topics' && dto.topics ? [...new Set(dto.topics)] : textList(before.topics);
    const other = url !== before.url || topics.join('\n') !== textList(before.topics).join('\n');
    const after = await this.repo.updateSource(id, {
      name: dto.name ?? before.name,
      isActive: dto.isActive ?? before.isActive,
      url,
      topics,
      // What was found at another address says nothing of this one.
      ...(other ? { lastReadAt: null, ideas: null, problem: null, skipped: [] } : {}),
    });
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: id,
      action: 'updated',
      before: logged(before),
      after: logged(after),
    });
    // rawasi:end audit
    if (other) await this.jobs.enqueue(READ_ARTICLE_SOURCE, { sourceId: id });
    return toSource(after);
  }

  async removeSource(id: string): Promise<void> {
    const gone = await this.sourceRow(id);
    await this.repo.removeSource(gone.id);
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: id,
      action: 'deleted',
      before: logged(gone),
    });
    // rawasi:end audit
  }

  async readSource(id: string): Promise<ArticleSourceDto> {
    await this.sourceRow(id);
    // Not read yet, as far as anyone who looks is told.
    const row = await this.repo.updateSource(id, { lastReadAt: null, ideas: null, problem: null });
    await this.jobs.enqueue(READ_ARTICLE_SOURCE, { sourceId: id });
    return toSource(row);
  }

  async list(q: ListQuery<ArticleFilterDto>) {
    const { rows, total } = await this.repo.findPage({
      state: q.state,
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows.map(toArticle), total, q.page, q.limit);
  }

  async get(id: string) {
    const row = await this.row(id);
    const other = row.post?.translations[0];
    const [post, translation] = await Promise.all([
      row.post ? this.posts.get(row.post.id) : null,
      other ? this.posts.get(other.id) : null,
    ]);
    return { ...toArticle(row), post, translation };
  }

  async write(dto: WriteArticleDto): Promise<ArticleDto> {
    await this.assertMayAsk();
    const { id } = await this.repo.ask({ topic: dto.topic ?? null, at: this.now() });
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: id,
      action: 'created',
      after: { topic: dto.topic ?? null },
    });
    // rawasi:end audit
    await this.enqueue(id);
    return toArticle(await this.row(id));
  }

  async rewrite(id: string, dto: RewriteArticleDto): Promise<ArticleDto> {
    const row = await this.row(id);
    const state = stateOf(row);
    const now = this.now();
    if (state === 'published') throw notWaiting();
    if (state === 'writing' && now.getTime() - row.askedAt.getTime() < STUCK_MS)
      throw beingWritten();
    await this.assertMayAsk();
    const note = dto.note?.trim() || null;
    if (!(await this.repo.askAgain(id, row, note, now))) throw beingWritten();
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: id,
      action: 'updated',
      before: { note: row.note },
      after: { note },
    });
    // rawasi:end audit
    await this.enqueue(id);
    return toArticle(await this.row(id));
  }

  async publish(id: string): Promise<ArticleDto> {
    const { postId } = await this.waiting(id);
    await this.writer.publish(postId);
    return this.decided(id);
  }

  /** Taken down and kept: it may be written again, and its idea is not taken up a second time. */
  async reject(id: string): Promise<ArticleDto> {
    const { postId, translations } = await this.waiting(id);
    await this.posts.archive(postId);
    for (const t of translations) if (t.status === 'draft') await this.posts.archive(t.id);
    return this.decided(id);
  }

  private async decided(id: string) {
    const row = await this.row(id);
    // rawasi:feature audit
    await this.audit.record({
      entityType: RESOURCE,
      entityId: id,
      action: 'updated',
      before: { state: 'waiting' },
      after: { state: stateOf(row) },
    });
    // rawasi:end audit
    return toArticle(row);
  }

  /** An article to be decided on: its post, a draft still. */
  private async waiting(id: string) {
    const row = await this.row(id);
    if (row.status === 'writing') throw beingWritten();
    if (stateOf(row) !== 'waiting' || !row.post) throw notWaiting();
    return { postId: row.post.id, translations: row.post.translations };
  }

  private async blocked() {
    return blockedNow(await this.ai.status('articles'));
  }

  /** The model may be asked, and the day has room for one more. */
  private async assertMayAsk() {
    const blocked = await this.blocked();
    if (blocked) throw refusal(blocked);
    const today = new Date(businessInstant(businessToday(this.now())));
    if ((await this.repo.asksSince(today)) >= MOST_ASKED)
      throw AppError.of(
        HttpStatus.TOO_MANY_REQUESTS,
        ERROR_CODES.ARTICLES_ENOUGH,
        'As many as a day takes were asked for: more tomorrow',
        { meta: { most: MOST_ASKED } },
      );
  }

  private enqueue(articleId: string) {
    return this.jobs.enqueue(WRITE_ARTICLE, { articleId }, { dedupeKey: articleId });
  }

  /** The address as it is kept: whole, and plainly on the open web (its name is looked up later). */
  private async address(url: string): Promise<string> {
    try {
      // An address with no scheme is one all the same: people copy them so.
      const whole = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
      return (await assertOutside(whole, () => Promise.resolve(['1.1.1.1']))).href;
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.ADDRESS_NOT_ALLOWED,
        'The address must be public https',
        { field: 'url' },
      );
    }
  }

  private async row(id: string): Promise<ArticleRow> {
    const row = await this.repo.find(id);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Article not found');
    return row;
  }

  private async sourceRow(id: string): Promise<ArticleSource> {
    const row = await this.repo.source(id);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Source not found');
    return row;
  }
}

const notWaiting = () =>
  AppError.conflict(ERROR_CODES.ARTICLE_NOT_WAITING, 'It is not waiting for a decision');
const beingWritten = () =>
  AppError.conflict(ERROR_CODES.ARTICLE_BEING_WRITTEN, 'It is being written now');

const settingsOf = (p: PlanSettings | PlanRow): PlanSettings => ({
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

// rawasi:feature audit
const logged = ({ name, url, topics, isActive }: ArticleSource) => ({
  name,
  url,
  topics: textList(topics),
  enabled: isActive,
});
// rawasi:end audit

const toSource = (s: ArticleSource): ArticleSourceDto => ({
  id: s.id,
  kind: s.kind as ArticleSourceDto['kind'],
  name: s.name,
  url: s.url,
  topics: textList(s.topics),
  isActive: s.isActive,
  lastReadAt: s.lastReadAt,
  ideas: s.ideas,
  problem: s.problem as SourceProblem | null,
});

/** Its state as people read it: decided in the posts' own editor, it is decided here too. */
export function stateOf(a: Pick<ArticleRow, 'status' | 'post'>): ArticleState {
  if (a.status !== 'written') return a.status === 'failed' ? 'failed' : 'writing';
  if (!a.post) return 'rejected';
  return a.post.status === 'published'
    ? 'published'
    : a.post.status === 'draft'
      ? 'waiting'
      : 'rejected';
}

const toArticle = (a: ArticleRow): ArticleDto => ({
  id: a.id,
  state: stateOf(a),
  title: a.post?.title ?? a.topic ?? a.ideaTitle,
  origin: a.origin as ArticleDto['origin'],
  sourceName: a.source?.name ?? null,
  sourceUrl: a.ideaUrl,
  planned: a.day !== null,
  note: a.note,
  issues: a.issues as unknown as FoundIssue[],
  problem: a.problem as ArticleProblem | null,
  postId: a.post?.id ?? null,
  publishedAt: a.post?.publishedAt ?? null,
  askedAt: a.askedAt,
});
