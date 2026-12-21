import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, PermanentJobError, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { ENV, type Env } from '../../../../config/env';
import { IndexNow, INDEXNOW_ENDPOINT, isPublicSite } from './indexnow';
import { CMS_INDEXNOW, type IndexNowData } from './indexnow.job';

/** Sends the changed addresses to IndexNow. A refusal is not tried again; a failure to reach it is. */
@Injectable()
@HandlesJob(CMS_INDEXNOW)
export class IndexNowHandler implements JobHandler<IndexNowData> {
  private readonly logger = new Logger(IndexNowHandler.name);

  constructor(
    private readonly indexNow: IndexNow,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ urls }: IndexNowData, ctx: JobContext): Promise<void> {
    const site = this.env.SITE_URL.replace(/\/+$/, '');
    if (!isPublicSite(site)) return;
    const key = await this.indexNow.key();
    if (!key) return;
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(site).host,
        key,
        keyLocation: `${site}/indexnow.txt`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return;
    const said = `${ctx.name} #${ctx.id}: IndexNow answered ${res.status}`;
    // 4xx: the key or the addresses are refused; trying again changes nothing.
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      this.logger.warn(said);
      throw new PermanentJobError(said);
    }
    throw new Error(said);
  }
}
