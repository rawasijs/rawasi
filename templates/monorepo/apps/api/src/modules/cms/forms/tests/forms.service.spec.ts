import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub, TX } from '../../../trash/tests/trash.stub';
import { contentRepo, NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsContentRepository } from '../../common/content.repository';
import type { ICmsMessagesService } from '../../messages/interfaces/messages.service.interface';
import type { CreateCmsFormDto, FormFieldDto } from '../dto/form.dto';
import { CmsFormsService } from '../forms.service';
import type { FormRow, ICmsFormsRepository } from '../interfaces/forms.repository.interface';

const field = (id: string, kind: FormFieldDto['kind'], over: Partial<FormFieldDto> = {}) => ({
  ...{ id, kind, label: { ar: id }, hint: null, placeholder: null, required: true },
  ...{ width: 'full' as const, options: [], role: null },
  ...over,
});
const FIELDS = [
  field('who', 'text', { label: { ar: 'الاسم', en: 'Name' }, role: 'name' }),
  field('mobile', 'mobile', { label: { ar: 'الجوال' } }),
];
const row = (over: Partial<FormRow> = {}): FormRow => ({
  id: 'f1',
  name: 'طلب صيانة',
  title: null,
  fields: FIELDS as never,
  button: { ar: 'أرسل', en: 'Send' },
  thanks: { ar: 'وصل طلبك' },
  notifyEmails: ['team@acme.sa'],
  createdAt: NOW,
  updatedAt: NOW,
  messagesCount: 3,
  ...over,
});
const dto = (over: Partial<CreateCmsFormDto> = {}): CreateCmsFormDto => ({
  ...{ name: 'طلب', fields: FIELDS, button: { ar: 'أرسل' }, thanks: { ar: 'شكرًا' } },
  ...over,
});

describe('CmsFormsService', () => {
  let forms: Mocked<ICmsFormsRepository>;
  let content: Mocked<ICmsContentRepository>;
  let messages: Pick<Mocked<ICmsMessagesService>, 'keep'>;
  let service: CmsFormsService;

  beforeEach(() => {
    forms = {
      findPage: vi.fn().mockResolvedValue({ rows: [row()], total: 1 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(row()),
      findMany: vi.fn().mockResolvedValue([row()]),
      create: vi.fn().mockResolvedValue({ id: 'f1' }),
      update: vi.fn(),
      delete: vi.fn(),
      contactId: vi.fn().mockResolvedValue(null),
    };
    content = contentRepo();
    messages = { keep: vi.fn().mockResolvedValue({ id: 'msg1' }) };
    service = new CmsFormsService(
      forms as unknown as ICmsFormsRepository,
      content as unknown as ICmsContentRepository,
      messages as unknown as ICmsMessagesService,
      trashStub(),
    );
  });
  const reasons = (dtoFields: FormFieldDto[]) =>
    service.create(dto({ fields: dtoFields })).then(
      () => [],
      (e: { items: { field: string; meta: { reason: string } }[] }) =>
        e.items.map((i) => `${i.field} ${i.meta.reason}`),
    );

  it('keeps of each question what its kind reads, and each address told once', async () => {
    await service.create(
      dto({
        fields: [
          ...FIELDS,
          field('note', 'textarea', {
            role: 'name',
            options: [{ value: 'x', label: { ar: 'x' } }],
          }),
        ],
        notifyEmails: ['Team@Acme.sa', 'team@acme.sa'],
      }),
    );
    expect(forms.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: null,
        notifyEmails: ['team@acme.sa'],
        fields: [...FIELDS, field('note', 'textarea')],
      }),
    );
  });

  it('refuses questions that cannot be asked, each at its place', async () => {
    const days = [{ value: 'sat', label: { ar: 'السبت' } }];
    expect(
      await reasons([
        field('1st', 'text'),
        field('mobile', 'mobile', { required: false }),
        field('mobile', 'text', { role: 'name' }),
        field('name', 'text', { role: 'name' }),
        field('day', 'select'),
        field('days', 'radio', { options: [...days, ...days] }),
      ]),
    ).toEqual([
      'fields.0.id id-invalid',
      'fields.2.id id-taken',
      'fields.3.role role-taken',
      'fields.4.options options-required',
      'fields.5.options option-taken',
      'fields contact-required',
    ]);
    expect(forms.create).not.toHaveBeenCalled();
  });

  it('changes only what is sent, and copies a form under a name of its own', async () => {
    await service.update('f1', { name: 'طلب موعد' });
    expect(forms.update).toHaveBeenCalledWith('f1', { name: 'طلب موعد' });
    await service.duplicate('f1');
    expect(forms.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'طلب صيانة (نسخة)', notifyEmails: ['team@acme.sa'] }),
    );
  });

  it('says what shows a form, and does not delete it while something does', async () => {
    const page = { kind: 'page', id: 'p1', title: 'الصيانة', locale: 'ar' };
    content.usedIn.mockResolvedValue([page]);
    forms.contactId.mockResolvedValue('f1');
    const uses = [{ kind: 'contact', id: null, title: null, locale: null }, page];
    expect(await service.get('f1')).toMatchObject({ isContact: true, messagesCount: 3, uses });
    await expect(service.remove('f1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_IN_USE', meta: { uses } })],
    });
    content.usedIn.mockResolvedValue([]);
    forms.contactId.mockResolvedValue(null);
    await service.remove('f1');
    expect(forms.delete).toHaveBeenCalledWith('f1', TX);
  });

  it('is asked in the visitor’s language, Arabic where there is no English', async () => {
    const [shown] = await service.shown(['f1', 'f1'], 'en');
    expect(forms.findMany).toHaveBeenCalledWith(['f1']);
    expect(shown).toMatchObject({ button: 'Send', thanks: 'وصل طلبك' });
    expect(shown!.fields.map((f) => f.label)).toEqual(['Name', 'الجوال']);
  });

  it('keeps the answers as a message, or says what to correct under each question', async () => {
    const answers = { who: 'سارة', mobile: '0551234567' };
    expect(await service.receive('f1', { answers, pageId: 'p1', locale: 'en' })).toEqual({
      id: 'msg1',
    });
    expect(messages.keep.mock.lastCall![0]).toMatchObject({
      ...{ name: 'سارة', mobile: '+966551234567', formId: 'f1', pageId: 'p1', locale: 'en' },
      answers: [
        { field: 'who', kind: 'text', label: 'Name', value: 'سارة' },
        { field: 'mobile', kind: 'mobile', label: 'الجوال', value: '+966551234567' },
      ],
    });
    await expect(service.receive('f1', { answers: { who: 'س' } })).rejects.toMatchObject({
      items: [
        { code: 'CMS_ANSWER_INVALID', field: 'answers.who', meta: { reason: 'too-short' } },
        { code: 'CMS_ANSWER_INVALID', field: 'answers.mobile', meta: { reason: 'required' } },
      ],
    });
  });

  it('answers a robot like anyone, and keeps nothing of it', async () => {
    expect((await service.receive('f1', { answers: {}, website: 'x' })).id).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(messages.keep).not.toHaveBeenCalled();
  });
});
