import { vi } from 'vitest';
import { loadEnv, type Env } from '../../../../config/env';
import type { CmsMedia, CmsPage } from '../../../../generated/prisma';
import type { ICmsContentRepository } from '../content.repository';
import { CmsEntries } from '../entries';
import { MediaUrls } from '../media-urls';
import { PreviewTokens } from '../preview-tokens';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';

/** Settings as the tests run with them. */
export const testEnv = (over: Record<string, string> = {}): Env =>
  loadEnv({
    DATABASE_URL: 'postgresql://x@localhost/x',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-0001',
    ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
    SITE_URL: 'https://acme.sa',
    MEDIA_BASE_URL: 'https://cdn.acme.sa/media/',
    ...over,
  });

export const NOW = new Date('2026-12-16T09:00:00Z');

export const mediaRow = (over: Partial<CmsMedia> = {}): CmsMedia => ({
  searchText: null,
  id: 'm1',
  key: 'cms/2026/12/m1.png',
  name: 'logo.png',
  mime: 'image/png',
  size: 100,
  width: 800,
  height: 600,
  alt: 'الشعار',
  posterId: null,
  sha256: 'abc',
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});

export const pageRow = (over: Partial<CmsPage> = {}): CmsPage => ({
  id: 'p1',
  locale: 'ar',
  slug: 'من-نحن',
  folder: null,
  title: 'من نحن',
  summary: null,
  blocks: [],
  mediaIds: [],
  links: [],
  uses: [],
  frame: 'site',
  excerpt: '',
  searchText: '',
  status: 'draft',
  publishedAt: null,
  seoTitle: null,
  seoDescription: null,
  noindex: false,
  coverId: null,
  translationOfId: null,
  version: 1,
  updatedById: 'u0',
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});

export type Mocked<T> = { [K in keyof T]: ReturnType<typeof vi.fn> };

export function contentRepo(): Mocked<ICmsContentRepository> {
  return {
    media: vi.fn().mockResolvedValue([]),
    oldSlug: vi.fn().mockResolvedValue(null),
    keepOldSlug: vi.fn(),
    releaseOldSlug: vi.fn(),
    addRevision: vi.fn(),
    pruneRevisions: vi.fn(),
    revisions: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    revision: vi.fn().mockResolvedValue(null),
    deleteRevisions: vi.fn(),
    listed: vi.fn((_from: string, ids: readonly string[]) => Promise.resolve([...ids])),
    usedIn: vi.fn().mockResolvedValue([]),
  };
}

/** What the site's links open: nothing, unless a test says. */
export const linksService = (): Mocked<ICmsLinksService> => ({
  lookup: vi.fn(),
  target: vi.fn(),
  targetsOf: vi.fn().mockResolvedValue([]),
  visitorLinks: vi.fn(),
  sources: vi.fn(),
  broken: vi.fn(),
});

/** The shared rules with a content repository the test controls. */
export function entriesWith(
  content: Mocked<ICmsContentRepository>,
  env = testEnv(),
  links = linksService(),
) {
  const clock = () => NOW;
  return new CmsEntries(
    content as unknown as ICmsContentRepository,
    new MediaUrls(env),
    new PreviewTokens(env, clock),
    links as unknown as ICmsLinksService,
    env,
    clock,
  );
}

/** A Prisma stand-in that runs a transaction's work with a marker client. */
export const TX = { tx: true };
export const fakePrisma = <T>() =>
  ({ $transaction: (fn: (t: unknown) => unknown) => fn(TX) }) as unknown as T;
