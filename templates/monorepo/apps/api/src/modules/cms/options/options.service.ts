import { Inject, Injectable } from '@nestjs/common';
import { asJson } from '../common/content';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import type { CmsOptionsDto } from './dto/options.dto';
import type { ICmsOptionsService } from './interfaces/options.service.interface';
import { readOptions } from './options';

/** The site's options: which of its own pages are open and their words, its buttons, the closed sign. */
@Injectable()
export class CmsOptionsService implements ICmsOptionsService {
  constructor(@Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository) {}

  async get(): Promise<CmsOptionsDto> {
    return readOptions((await this.settings.find())?.options);
  }

  async update(dto: CmsOptionsDto): Promise<CmsOptionsDto> {
    // Read as it will be: a page sent twice, or one the site does not have, is not kept.
    await this.settings.saveOptions(asJson(readOptions(asJson(dto) as never)));
    return this.get();
  }
}
