import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery, SearchPaginationQueryDto, UuidLookupQueryDto } from '@rawasi/nest-common';
// rawasi:feature marketing
import type { Visitor } from '@rawasi/server';
// rawasi:end marketing
import { paginated, truncateText, type Locale } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { textList } from '../../../database/engine';
import { inUse } from '../common/content';
import { CMS_CONTENT_REPOSITORY, type ICmsContentRepository } from '../common/content.repository';
import type { CmsUseDto } from '../common/use.dto';
import { localized, textIn } from '../common/localized';
import type { CmsMessageReceivedDto } from '../messages/dto/message.dto';
import {
  CMS_MESSAGES_SERVICE,
  type ICmsMessagesService,
} from '../messages/interfaces/messages.service.interface';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import { messageOf, readAnswers } from './answers';
import type {
  CmsFormDto,
  CmsFormSummaryDto,
  CreateCmsFormDto,
  PublicFormDto,
  SendCmsFormDto,
  UpdateCmsFormDto,
} from './dto/form.dto';
import {
  cleanField,
  fieldProblems,
  readFields,
  type FieldProblem,
  type FormField,
} from './form-fields';
import {
  CMS_FORMS_REPOSITORY,
  type FormRow,
  type ICmsFormsRepository,
} from './interfaces/forms.repository.interface';
import type { ICmsFormsService } from './interfaces/forms.service.interface';

const PROBLEMS: Record<FieldProblem, string> = {
  'id-invalid': 'An id is English letters, digits and hyphens',
  'id-taken': 'Another question has this id',
  'options-required': 'Add at least one choice',
  'option-taken': 'Two choices are the same',
  'role-taken': 'Another question has this role',
  'contact-required': 'Require an email or a mobile: nobody can be answered without one',
};

/**
 * The forms the staff build: their questions in both languages, and what visitors answer. A page's
 * `form` section shows any of them, and so may the contact page (`/cms/options`).
 */
@Injectable()
export class CmsFormsService implements ICmsFormsService {
  constructor(
    @Inject(CMS_FORMS_REPOSITORY) private readonly forms: ICmsFormsRepository,
    @Inject(CMS_CONTENT_REPOSITORY) private readonly content: ICmsContentRepository,
    @Inject(CMS_MESSAGES_SERVICE) private readonly messages: ICmsMessagesService,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<SearchPaginationQueryDto>) {
    const [{ rows, total }, contactId] = await Promise.all([
      this.forms.findPage({ search: q.search, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.forms.contactId(),
    ]);
    return paginated(
      rows.map((f) => summary(f, contactId)),
      total,
      q.page,
      q.limit,
    );
  }

  async lookup(q: ListQuery<UuidLookupQueryDto>) {
    const { rows, total } = await this.forms.lookup({
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<CmsFormDto> {
    const form = await this.row(id);
    const contactId = await this.forms.contactId();
    return {
      ...summary(form, contactId),
      ...contentOf(form),
      uses: await this.usesOf(id, contactId),
    };
  }

  async create(dto: CreateCmsFormDto): Promise<CmsFormDto> {
    const { id } = await this.forms.create({
      name: dto.name,
      title: dto.title ?? null,
      fields: checked(dto.fields),
      button: dto.button,
      thanks: dto.thanks,
      notifyEmails: emails(dto.notifyEmails),
    });
    return this.get(id);
  }

  async update(id: string, dto: UpdateCmsFormDto): Promise<CmsFormDto> {
    await this.row(id);
    const { fields, notifyEmails, ...rest } = dto;
    await this.forms.update(id, {
      ...rest,
      ...(fields ? { fields: checked(fields) } : {}),
      ...(notifyEmails ? { notifyEmails: emails(notifyEmails) } : {}),
    });
    return this.get(id);
  }

  async duplicate(id: string): Promise<CmsFormDto> {
    const form = await this.row(id);
    return this.create({ ...contentOf(form), name: `${truncateText(form.name, 100)} (نسخة)` });
  }

  async remove(id: string): Promise<void> {
    const { name } = await this.row(id);
    const uses = await this.usesOf(id, await this.forms.contactId());
    if (uses.length > 0) throw inUse('The site still shows this form', uses);
    await this.trash.remove({ type: 'cms-forms', model: 'CmsForm', id, title: name }, (tx) =>
      this.forms.delete(id, tx),
    );
  }

  async shown(ids: readonly string[], locale: Locale): Promise<PublicFormDto[]> {
    return (await this.forms.findMany([...new Set(ids)])).map((f) => inLanguage(f, locale));
  }

  async receive(
    id: string,
    dto: SendCmsFormDto,
    // rawasi:feature marketing
    visitor: Visitor | null = null,
    // rawasi:end marketing
  ): Promise<CmsMessageReceivedDto> {
    // A robot filled the field people never see: answered like anyone, kept by no one.
    if (dto.website) return { id: randomUUID() };
    const locale = dto.locale ?? 'ar';
    const { fields } = inLanguage(await this.row(id), locale);
    const { answers, problems } = readAnswers(fields, dto.answers);
    if (problems.length > 0)
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        problems.map((p) => ({
          code: ERROR_CODES.CMS_ANSWER_INVALID,
          field: `answers.${p.field}`,
          message: 'Check this answer',
          meta: { reason: p.reason },
        })),
      );
    return this.messages.keep(
      { ...messageOf(fields, answers), locale, formId: id, answers, pageId: dto.pageId },
      // rawasi:feature marketing
      { source: dto.source, visitor },
      // rawasi:end marketing
    );
  }

  /** What shows a form: the contact page, and the pages and posts whose body names it. */
  private async usesOf(id: string, contactId: string | null): Promise<CmsUseDto[]> {
    return [
      ...(contactId === id
        ? [{ kind: 'contact' as const, id: null, title: null, locale: null }]
        : []),
      ...(await this.content.usedIn('forms', id)),
    ];
  }

  private async row(id: string): Promise<FormRow> {
    const form = await this.forms.findById(id);
    if (!form) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Form not found');
    return form;
  }
}

/** The questions as they are kept, or what is wrong with them. */
function checked(given: readonly FormField[]): FormField[] {
  const problems = fieldProblems(given);
  if (problems.length > 0)
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      problems.map((p) => ({
        code: ERROR_CODES.CMS_FORM_INVALID,
        field: p.field,
        message: PROBLEMS[p.reason],
        meta: { reason: p.reason },
      })),
    );
  return given.map(cleanField);
}

const emails = (given: string[] | undefined) => [
  ...new Set((given ?? []).map((e) => e.trim().toLowerCase())),
];

const summary = (f: FormRow, contactId: string | null): CmsFormSummaryDto => ({
  id: f.id,
  name: f.name,
  fieldsCount: readFields(f.fields).length,
  messagesCount: f.messagesCount,
  isContact: f.id === contactId,
  createdAt: f.createdAt,
  updatedAt: f.updatedAt,
});

/** What of a form the staff write, besides its name. */
const contentOf = (f: FormRow) => ({
  title: localized(f.title),
  fields: readFields(f.fields),
  button: localized(f.button) ?? { ar: '' },
  thanks: localized(f.thanks) ?? { ar: '' },
  notifyEmails: textList(f.notifyEmails),
});

function inLanguage(form: FormRow, locale: Locale): PublicFormDto {
  const { title, fields, button, thanks } = contentOf(form);
  return {
    id: form.id,
    title: title && textIn(title, locale),
    button: textIn(button, locale),
    thanks: textIn(thanks, locale),
    fields: fields.map((f) => ({
      id: f.id,
      kind: f.kind,
      label: textIn(f.label, locale),
      hint: f.hint && textIn(f.hint, locale),
      placeholder: f.placeholder && textIn(f.placeholder, locale),
      required: f.required,
      width: f.width,
      options: f.options.map((o) => ({ value: o.value, label: textIn(o.label, locale) })),
      role: f.role,
    })),
  };
}
