import type { ListQuery, SearchPaginationQueryDto, UuidLookupQueryDto } from '@rawasi/nest-common';
// rawasi:feature marketing
import type { Visitor } from '@rawasi/server';
// rawasi:end marketing
import type { Locale, Paginated } from '@rawasi/shared';
import type { CmsMessageReceivedDto } from '../../messages/dto/message.dto';
import type {
  CmsFormDto,
  CmsFormLookupDto,
  CmsFormSummaryDto,
  CreateCmsFormDto,
  PublicFormDto,
  SendCmsFormDto,
  UpdateCmsFormDto,
} from '../dto/form.dto';

export const CMS_FORMS_SERVICE = Symbol('CMS_FORMS_SERVICE');

export interface ICmsFormsService {
  list(q: ListQuery<SearchPaginationQueryDto>): Promise<Paginated<CmsFormSummaryDto>>;
  lookup(q: ListQuery<UuidLookupQueryDto>): Promise<Paginated<CmsFormLookupDto>>;
  get(id: string): Promise<CmsFormDto>;
  create(dto: CreateCmsFormDto): Promise<CmsFormDto>;
  update(id: string, dto: UpdateCmsFormDto): Promise<CmsFormDto>;
  duplicate(id: string): Promise<CmsFormDto>;
  remove(id: string): Promise<void>;
  /** These forms as visitors are asked them; one that is gone is left out. */
  shown(ids: readonly string[], locale: Locale): Promise<PublicFormDto[]>;
  /** A visitor's answers: checked question by question, and kept as a message. */
  receive(
    id: string,
    dto: SendCmsFormDto,
    // rawasi:feature marketing
    /** Whose they are, when the site's server says: the ad platforms match by it. */
    visitor?: Visitor | null,
    // rawasi:end marketing
  ): Promise<CmsMessageReceivedDto>;
}
