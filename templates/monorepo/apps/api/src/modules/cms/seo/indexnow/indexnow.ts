import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../../common/clock';
import { ENV, type Env } from '../../../../config/env';
import { asJson, sitePath, type ContentKind } from '../../common/content';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../../settings/interfaces/settings.repository.interface';
import { readSeo } from '../seo';
import { CMS_INDEXNOW } from './indexnow.job';

/** What an entry was, or is: enough to know its address and whether visitors see it. */
export interface Shown {
  status: string;
  publishedAt: Date | string | null;
  locale: string;
  slug: string;
  /** A page's. */
  folder?: string | null;
}

/** Search engines (Bing, Yandex, Naver, Seznam) hear of it this way; Google reads the sitemap. */
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

/** A site the world can reach: none on this machine, and only over HTTPS. */
export const isPublicSite = (url: string): boolean => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(hostname);
  } catch {
    return false;
  }
};

/**
 * Tells search engines at once of a page that went live, changed, moved or went (IndexNow), in
 * the background. Its key is made once and kept with the search settings; the site answers it at
 * `/indexnow.txt`. Off in the search settings, or for a site on this machine, nothing is sent.
 */
@Injectable()
export class IndexNow {
  private readonly logger = new Logger(IndexNow.name);

  constructor(
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  private live(e: Shown | null | undefined): e is Shown {
    return (
      !!e && e.status === 'published' && !!e.publishedAt && new Date(e.publishedAt) <= this.now()
    );
  }

  /** An entry changed from `before` to `after` (null: there is none): each address seen then or now. */
  async changed(kind: ContentKind, before: Shown | null, after: Shown | null): Promise<void> {
    if (!isPublicSite(this.env.SITE_URL)) return;
    const base = this.env.SITE_URL.replace(/\/+$/, '');
    const urls = [
      ...new Set(
        [before, after]
          .filter((e) => this.live(e))
          .map((e) => `${base}${sitePath(kind, e.locale, e.slug, e.folder)}`),
      ),
    ];
    if (urls.length === 0) return;
    // The change is saved: a queue that cannot take the news now loses the news, never the change.
    await this.jobs
      .enqueue(CMS_INDEXNOW, { urls })
      .catch((e: unknown) =>
        this.logger.warn(`IndexNow not queued: ${e instanceof Error ? e.message : String(e)}`),
      );
  }

  /** The site's key, made the first time it is asked for; null while IndexNow is off. */
  async key(): Promise<string | null> {
    const row = await this.settings.find();
    const seo = readSeo(row?.seo);
    if (!seo.indexNow) return null;
    const kept = (row?.seo as { indexNowKey?: unknown } | null)?.indexNowKey;
    if (typeof kept === 'string' && /^[a-f0-9]{32}$/.test(kept)) return kept;
    const key = randomBytes(16).toString('hex');
    await this.settings.saveSeo(asJson({ ...seo, indexNowKey: key }));
    return key;
  }
}
