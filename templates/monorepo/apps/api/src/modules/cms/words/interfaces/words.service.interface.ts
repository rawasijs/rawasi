import type { CmsWordDto, UpdateCmsWordsDto } from '../dto/words.dto';

export const CMS_WORDS_SERVICE = Symbol('CMS_WORDS_SERVICE');

export interface ICmsWordsService {
  /** The words the staff changed, by key. */
  list(): Promise<CmsWordDto[]>;
  /** The words given change, the others stay; null is the site's own again. */
  update(dto: UpdateCmsWordsDto): Promise<CmsWordDto[]>;
}
