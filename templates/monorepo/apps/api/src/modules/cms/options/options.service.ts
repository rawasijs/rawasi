import { Inject, Injectable } from '@nestjs/common';
import { asJson, missing } from '../common/content';
import { CMS_CONTENT_REPOSITORY, type ICmsContentRepository } from '../common/content.repository';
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
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    @Inject(CMS_CONTENT_REPOSITORY) private readonly content: Pick<ICmsContentRepository, 'listed'>,
  ) {}

  async get(): Promise<CmsOptionsDto> {
    return readOptions((await this.settings.find())?.options);
  }

  async update(dto: CmsOptionsDto): Promise<CmsOptionsDto> {
    const { formId } = dto.contact ?? {};
    if (formId && (await this.content.listed('forms', [formId])).length === 0)
      throw missing('contact.formId', 'Form');
    // Read as it will be: a page sent twice, or one the site does not have, is not kept.
    // The contact page's form stays as it is when it is not said.
    const contact = dto.contact ?? (await this.get()).contact;
    await this.settings.saveOptions(asJson(readOptions(asJson({ ...dto, contact }) as never)));
    return this.get();
  }
}
