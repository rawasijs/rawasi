import { mediaIdsOf, type Block } from '@rawasi/cms';
import { textList } from '../../src/database/engine';
import type { CmsPage, CmsPost, PrismaClient } from '../../src/generated/prisma';
import { REVISIONS_KEPT, type PageFrame } from '../../src/modules/cms/common/cms.constants';
import { asJson, blocksOf, checkBlocks, derivedOf } from '../../src/modules/cms/common/content';
import { CmsContentRepository } from '../../src/modules/cms/common/content.repository';
import type { EntrySnapshot } from '../../src/modules/cms/common/entries';
import type { PrismaService } from '../../src/database/prisma.service';
import sets from './changes.json';

/** Words put in the place of others wherever a page says them; with `field`, in that field alone. */
export interface Change {
  /** What it is, for whoever runs it. */
  what: string;
  /** The words as the page says them now, exactly. */
  replace: string;
  with: string;
  /** `title`, `summary`, `seoTitle`, or a field of a section (`text`, `button`, `href`). */
  field?: string;
}

export interface EntryChanges {
  kind: 'page' | 'post';
  locale: 'ar' | 'en';
  slug: string;
  changes: Change[];
}

export interface ChangeSet {
  key: string;
  about: string;
  /** Not made until it is asked for by its key: what it says is not true yet. */
  waits?: boolean;
  entries: EntryChanges[];
}

export const CHANGE_SETS = sets as ChangeSet[];

/** The sets to make: the one named, or all that do not wait to be. */
export function setsToMake(all: readonly ChangeSet[], named?: string): ChangeSet[] {
  if (named === undefined) return all.filter((s) => !s.waits);
  const set = all.find((s) => s.key === named);
  if (!set) throw new Error(`--set is one of: ${all.map((s) => s.key).join(', ')}`);
  return [set];
}

/** What a page or a post says. */
export type Body = Pick<
  EntrySnapshot,
  'title' | 'summary' | 'seoTitle' | 'seoDescription' | 'blocks'
>;

/** What a section is and what it names: never words. */
const NOT_WORDS = new Set(['type', 'section', 'mediaId', 'anchor']);

/** The page with the change made; null when it no longer says those words. */
export function withChange(body: Body, { replace, with: to, field }: Change): Body | null {
  if (!replace) throw new Error('A change says which words it replaces');
  let found = false;
  const said = (value: unknown, key: string): unknown => {
    if (typeof value === 'string') {
      if (NOT_WORDS.has(key) || (field && key !== field) || !value.includes(replace)) return value;
      // Said already: the new words hold the old ones.
      if (to.includes(replace) && value.includes(to)) return value;
      found = true;
      return value.replaceAll(replace, () => to);
    }
    if (Array.isArray(value)) return value.map((v) => said(v, key));
    if (typeof value === 'object' && value !== null)
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, said(v, k)]));
    return value;
  };
  const next = said(body, '') as Body;
  return found ? next : null;
}

export interface EntryReport {
  /** `page ar/من-نحن`. */
  entry: string;
  /** What is changed (or would be). */
  changed: string[];
  /** What the page no longer says as the change has it, or was changed already: left as it is. */
  left: string[];
}

/**
 * Makes a set of changes on a site already running. A page is kept as it was in its history first,
 * to go back to. Without `save` it only tells what it would do.
 */
export async function makeChanges(
  prisma: PrismaClient,
  set: ChangeSet,
  { save }: { save: boolean },
): Promise<EntryReport[]> {
  const reports: EntryReport[] = [];
  for (const { kind, locale, slug, changes } of set.entries) {
    const report: EntryReport = { entry: `${kind} ${locale}/${slug}`, changed: [], left: [] };
    reports.push(report);
    const where = { locale_slug: { locale, slug } };
    const page = kind === 'page' ? await prisma.cmsPage.findUnique({ where }) : null;
    const post = kind === 'post' ? await prisma.cmsPost.findUnique({ where }) : null;
    const row = page ?? post;
    if (!row) {
      report.left.push('nothing is at this address');
      continue;
    }
    const { title, summary, seoTitle, seoDescription } = row;
    let body: Body = { title, summary, seoTitle, seoDescription, blocks: blocksOf(row.blocks) };
    for (const change of changes) {
      const next = withChange(body, change);
      (next ? report.changed : report.left).push(change.what);
      body = next ?? body;
    }
    if (save && report.changed.length > 0)
      await saveBody(prisma, report.entry, { page, post }, body);
  }
  return reports;
}

/** Saves an entry as the admin does: its body checked, what is kept beside it made again. */
async function saveBody(
  prisma: PrismaClient,
  name: string,
  { page, post }: { page: CmsPage | null; post: CmsPost | null },
  body: Body,
): Promise<void> {
  const row = (page ?? post)!;
  const blocks: Block[] = checkBlocks(body.blocks);
  const tags = post ? textList(post.tags) : [];
  const { readingMinutes, ...derived } = derivedOf(body.title, body.summary, blocks, tags);
  const data = {
    ...body,
    ...derived,
    blocks: asJson(blocks),
    mediaIds: [...new Set([...(row.coverId ? [row.coverId] : []), ...mediaIdsOf(blocks)])],
    updatedById: null,
    version: row.version + 1,
  };
  const { title, slug, summary, seoTitle, seoDescription, noindex, coverId } = row;
  const before: EntrySnapshot = {
    ...{ title, slug, summary, seoTitle, seoDescription, noindex, coverId },
    blocks: blocksOf(row.blocks),
    ...(page ? { frame: page.frame as PageFrame } : {}),
    ...(post ? { categoryId: post.categoryId, tags, featured: post.featured } : {}),
  };
  const kind = page ? 'page' : 'post';
  // The admin's own history, without the app around it.
  const history = new CmsContentRepository(prisma as PrismaService);
  await prisma.$transaction(async (tx) => {
    const mine = { where: { id: row.id, version: row.version } };
    const { count } = page
      ? await tx.cmsPage.updateMany({ ...mine, data })
      : await tx.cmsPost.updateMany({ ...mine, data: { ...data, readingMinutes } });
    if (count === 0) throw new Error(`${name} was saved by someone just now: run this again`);
    const { id: entryId, version, updatedById: authorId, updatedAt: createdAt } = row;
    const revision = { kind, entryId, version, authorId, createdAt } as const;
    await history.addRevision({ ...revision, snapshot: asJson(before) }, tx);
    await history.pruneRevisions(kind, entryId, REVISIONS_KEPT, tx);
  });
}
