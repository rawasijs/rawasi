import { defineJob } from '@rawasi/nest-jobs';

/** The site's addresses whose pages changed: published, changed, taken down or moved. */
export interface IndexNowData {
  urls: string[];
}

export const CMS_INDEXNOW = defineJob<IndexNowData>('cms-indexnow', { attempts: 3 });
