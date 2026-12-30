import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { SUPPORTED_LOCALES } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { asJson } from '../common/content';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import type { CmsWordDto, UpdateCmsWordsDto } from './dto/words.dto';
import type { ICmsWordsService } from './interfaces/words.service.interface';
import { readWords, WORDS_MAX, type ChangedWords } from './words';

/**
 * The words the site says by itself (a button, what a form answers, a page that is not there): its
 * own, in `packages/strings`, but for those the staff changed. Only what was changed is kept, so a
 * word the project adds or rewrites is on the site at its next release.
 */
@Injectable()
export class CmsWordsService implements ICmsWordsService {
  constructor(@Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository) {}

  async list(): Promise<CmsWordDto[]> {
    return dtoOf(readWords((await this.settings.find())?.words));
  }

  async update({ words }: UpdateCmsWordsDto): Promise<CmsWordDto[]> {
    const now = readWords((await this.settings.find())?.words);
    for (const change of words)
      for (const locale of SUPPORTED_LOCALES) {
        const text = change[locale];
        if (text === null) delete now[locale][change.key];
        else if (text !== undefined) now[locale][change.key] = text;
      }
    if (SUPPORTED_LOCALES.some((l) => Object.keys(now[l]).length > WORDS_MAX))
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'Too many words', {
        field: 'words',
      });
    await this.settings.saveWords(asJson(now));
    return dtoOf(now);
  }
}

const dtoOf = ({ ar, en }: ChangedWords): CmsWordDto[] =>
  [...new Set([...Object.keys(ar), ...Object.keys(en)])]
    .sort()
    .map((key) => ({ key, ar: ar[key] ?? null, en: en[key] ?? null }));
