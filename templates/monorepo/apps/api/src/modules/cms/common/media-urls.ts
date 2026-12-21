import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../../../config/env';
import type { MediaRefDto } from './content.dto';

/** What a media row gives to build its reference. */
export interface MediaRow {
  id: string;
  key: string;
  name: string;
  mime: string;
  alt: string;
  width: number | null;
  height: number | null;
  poster?: { key: string } | null;
}

/** Every image address the API gives: `MEDIA_BASE_URL` and the file's key. */
@Injectable()
export class MediaUrls {
  private readonly base: string;

  constructor(@Inject(ENV) env: Env) {
    this.base = env.MEDIA_BASE_URL.replace(/\/+$/, '');
  }

  url(key: string): string {
    return `${this.base}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }

  ref(m: MediaRow): MediaRefDto {
    return {
      id: m.id,
      url: this.url(m.key),
      name: m.name,
      mime: m.mime,
      alt: m.alt,
      width: m.width,
      height: m.height,
      poster: m.poster ? this.url(m.poster.key) : null,
    };
  }

  refOrNull(m: MediaRow | null | undefined): MediaRefDto | null {
    return m ? this.ref(m) : null;
  }
}
