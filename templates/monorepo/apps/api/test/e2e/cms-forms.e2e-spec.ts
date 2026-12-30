import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  sent,
  tokenFor,
  type ErrorBody,
} from './harness';

type Form = {
  id: string;
  name: string;
  messagesCount: number;
  isContact: boolean;
  notifyEmails: string[];
  uses: { kind: string; title: string | null }[];
};
type Page = {
  id: string;
  version: number;
  blocks: { data: { form: string } }[];
  forms: { id: string; button: string; fields: { label: string }[] }[];
};
type Message = {
  id: string;
  name: string;
  body: string;
  mobile: string;
  form: { id: string; name: string } | null;
  page: { title: string } | null;
  answers: { label: string; value: string }[];
};
type Paged<T> = { data: T[]; meta: { total: number; limit: number } };

const FORM = {
  name: 'طلب صيانة',
  fields: [
    { id: 'who', kind: 'text', label: { ar: 'الاسم', en: 'Name' }, required: true, role: 'name' },
    { id: 'mobile', kind: 'mobile', label: { ar: 'الجوال', en: 'Mobile' }, required: true },
    {
      id: 'days',
      kind: 'checkboxes',
      label: { ar: 'الأيام المناسبة', en: 'Days' },
      required: false,
      options: [
        { value: 'sat', label: { ar: 'السبت', en: 'Saturday' } },
        { value: 'sun', label: { ar: 'الأحد', en: 'Sunday' } },
      ],
    },
  ],
  button: { ar: 'أرسل الطلب', en: 'Send it' },
  thanks: { ar: 'نتصل بك اليوم', en: 'We call you today' },
  notifyEmails: ['Repairs@example.com', 'manager@example.com'],
};

/** The forms the staff build: made, shown on a page and on the contact page, answered and kept. */
describe('cms forms', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let writer: string;
  let form: Form;
  let page: Page;
  const http = () => request(app.getHttpServer());
  const errors = (res: { body: unknown }) => (res.body as ErrorBody).errors;
  const get = async <T>(path: string, token = admin, status = 200) =>
    (await http().get(`/api/v1/${path}`).set(bearer(token)).expect(status)).body as T;
  const send = async <T>(
    method: 'post' | 'put' | 'patch',
    path: string,
    body: object = {},
    status = 200,
    token = admin,
  ) =>
    (await http()[method](`/api/v1/${path}`).set(bearer(token)).send(body).expect(status))
      .body as T;
  const showing = (id: string) => [
    { type: 'section', section: 'form', data: { title: 'اطلب صيانة', form: id } },
  ];

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    const role = await prisma.role.create({
      data: { name: 'writer', permissions: ['cms-pages:view', 'cms-pages:update'] },
    });
    await addPerson(prisma, 'writer@example.com', { staffRoleId: role.id });
    writer = await tokenFor(app, prisma, 'writer@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('are built by those allowed, and picked by whoever writes a page', async () => {
    await http().get('/api/v1/cms/forms').expect(401);
    await get('cms/forms', writer, 403);
    await send('post', 'cms/forms', FORM, 403, writer);
    form = await send<Form>('post', 'cms/forms', FORM, 201);
    expect(form).toMatchObject({
      ...{ name: 'طلب صيانة', messagesCount: 0, isContact: false, uses: [] },
      notifyEmails: ['repairs@example.com', 'manager@example.com'],
    });
    const listed = await get<Paged<Form>>(`cms/forms?search=${encodeURIComponent('صيانه')}`);
    expect(listed.data.map((f) => f.id)).toEqual([form.id]);
    const picks = await get<Paged<Form>>('cms/forms/lookup', writer);
    expect(picks).toMatchObject({
      data: [{ id: form.id, name: 'طلب صيانة' }],
      meta: { limit: 15 },
    });
  });

  it('refuse a form nobody could be answered from, each problem at its place', async () => {
    const [who, , days] = FORM.fields;
    const res = await http()
      .post('/api/v1/cms/forms')
      .set(bearer(admin))
      .send({ ...FORM, fields: [who, { ...days, options: [] }] })
      .expect(400);
    expect(errors(res)).toEqual([
      expect.objectContaining({ code: 'CMS_FORM_INVALID', field: 'fields.1.options' }),
      expect.objectContaining({ code: 'CMS_FORM_INVALID', meta: { reason: 'contact-required' } }),
    ]);
    await send('post', 'cms/forms', { ...FORM, fields: [null] }, 400);
    await send('patch', `cms/forms/${form.id}`, { button: null }, 400);
  });

  it('are shown on the pages that name them, in the page’s language', async () => {
    const bad = await http()
      .post('/api/v1/cms/pages')
      .set(bearer(admin))
      .send({ title: 'x', blocks: showing('b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1') })
      .expect(400);
    expect(errors(bad)[0]).toMatchObject({
      ...{ code: 'CMS_BLOCK_INVALID', field: 'blocks.0.data.form' },
      meta: { reason: 'BLOCK_PICK_INVALID' },
    });
    page = await send<Page>(
      'post',
      'cms/pages',
      { title: 'الصيانة', slug: 'repairs', blocks: showing(form.id) },
      201,
    );
    await send('post', `cms/pages/${page.id}/publish`);
    const shown = await get<Page>('site/pages/repairs');
    expect(shown.forms).toHaveLength(1);
    expect(shown.forms[0]).toMatchObject({ id: form.id, button: 'أرسل الطلب' });
    expect((await get<Page['forms'][number]>(`site/forms/${form.id}?locale=en`)).fields[0]).toEqual(
      {
        ...{ id: 'who', kind: 'text', label: 'Name', hint: null, placeholder: null },
        ...{ required: true, width: 'full', options: [], role: 'name' },
      },
    );
  });

  it('keep what visitors answer, and email who is told', async () => {
    const path = `/api/v1/site/forms/${form.id}`;
    const answers = { who: 'سارة', mobile: '٠٥٥١٢٣٤٥٦٧', days: ['sun', 'sat'] };
    await http().post(path).send({ answers, pageId: page.id }).expect(202);
    const wrong = await http()
      .post(path)
      .send({ answers: { who: 'س', days: ['mon'] } })
      .expect(400);
    const code = 'CMS_ANSWER_INVALID';
    expect(errors(wrong)).toMatchObject([
      { code, field: 'answers.who', meta: { reason: 'too-short' } },
      { code, field: 'answers.mobile', meta: { reason: 'required' } },
      { code, field: 'answers.days', meta: { reason: 'option' } },
    ]);
    await http().post(path).send({ answers: 'x' }).expect(400);
    await http().post(path).send({ answers, website: 'http://spam.example' }).expect(202);
    await http()
      .post('/api/v1/site/forms/b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1')
      .send({ answers })
      .expect(404);

    const { data } = await get<Paged<Message>>(`cms/messages?formId=${form.id}`);
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({
      ...{ name: 'سارة', mobile: '+966551234567', body: 'الأيام المناسبة: السبت، الأحد' },
      form: { id: form.id, name: 'طلب صيانة' },
      page: { title: 'الصيانة' },
    });
    expect(data[0]!.answers.map((a) => [a.label, a.value])).toEqual([
      ['الاسم', 'سارة'],
      ['الجوال', '+966551234567'],
      ['الأيام المناسبة', 'السبت، الأحد'],
    ]);
    const { emails } = await sent(app);
    expect(emails.map((e) => e.to)).toEqual(['repairs@example.com', 'manager@example.com']);
    expect(emails[0]!.text).toContain('السبت، الأحد');
    expect((await get<Form>(`cms/forms/${form.id}`)).messagesCount).toBe(1);
  });

  it('stand on the contact page when the options say so', async () => {
    const options = await get<object>('cms/options');
    await send('put', 'cms/options', { ...options, contact: { formId: page.id } }, 400);
    await send('put', 'cms/options', { ...options, contact: { formId: form.id } });
    expect((await get<{ options: { contact: object } }>('site')).options.contact).toEqual({
      formId: form.id,
    });
  });

  it('are not deleted while something shows them; their messages outlive them', async () => {
    expect((await get<Form>(`cms/forms/${form.id}`)).uses.map((u) => [u.kind, u.title])).toEqual([
      ['contact', null],
      ['page', 'الصيانة'],
    ]);
    const remove = (status: number) =>
      http().delete(`/api/v1/cms/forms/${form.id}`).set(bearer(admin)).expect(status);
    expect(errors(await remove(409))[0]).toMatchObject({ code: 'CMS_IN_USE' });
    const options = await get<object>('cms/options');
    await send('put', 'cms/options', { ...options, contact: { formId: null } });
    await remove(409);
    const { version } = await get<Page>(`cms/pages/${page.id}`);
    const saved = await send<Page>('patch', `cms/pages/${page.id}`, { version, blocks: [] });
    const copy = await send<Form>('post', `cms/forms/${form.id}/duplicate`, {}, 201);
    expect(copy).toMatchObject({ name: 'طلب صيانة (نسخة)', messagesCount: 0 });
    await remove(204);
    const { data } = await get<Paged<Message>>('cms/messages');
    expect(data[0]).toMatchObject({ name: 'سارة', form: null });
    expect(data[0]!.answers).toHaveLength(3);

    // An older version that named it comes back without it.
    const { data: versions } = await get<Paged<{ id: string }>>(`cms/pages/${page.id}/revisions`);
    const back = await send<Page>(
      'post',
      `cms/pages/${page.id}/revisions/${versions[0]!.id}/restore`,
      { version: saved.version },
    );
    expect(back.blocks[0]!.data.form).toBe('');
  });
});
