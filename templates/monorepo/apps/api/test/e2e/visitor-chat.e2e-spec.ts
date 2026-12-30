import type { INestApplication } from '@nestjs/common';
import type { AiModel, ModelRequest, ModelResponse } from '@rawasi/ai';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  ChatAnswerDto,
  ChatSettingsDto,
  ChatStatusDto,
  VisitorChatDto,
  VisitorChatSummaryDto,
} from '../../src/modules/visitor-chat/dto/visitor-chat.dto';
import { PrismaClient } from '../../src/generated/prisma';
import { MODEL_FROM } from '../../src/modules/ai/ai-model';
import type { AiUsageDto } from '../../src/modules/ai/dto/ai-usage.dto';
import { VISITOR_CHAT_SERVICE } from '../../src/modules/visitor-chat/interfaces/visitor-chat.interface';
import type { IVisitorChatService } from '../../src/modules/visitor-chat/interfaces/visitor-chat.interface';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

const usage = { inputTokens: 100, outputTokens: 20 };
type Tool = { name: string; input: Record<string, unknown> };

/** The model, scripted: each question's tools, then its answer. */
class ScriptedModel implements AiModel {
  requests: ModelRequest[] = [];
  tools: Tool[] = [];
  answer = 'نوصل إلى كل المدن.';

  complete(req: ModelRequest): Promise<ModelResponse> {
    this.requests.push(structuredClone(req));
    const tool = this.tools.shift();
    return Promise.resolve(
      tool
        ? {
            content: [{ type: 'tool_use', id: `t${this.requests.length}`, ...tool }],
            stopReason: 'tool_use',
            usage,
          }
        : { content: [{ type: 'text', text: this.answer }], stopReason: 'end', usage },
    );
  }
  /** What the last tool gave back. */
  get found() {
    return JSON.stringify(this.requests.at(-1)!.messages.at(-1)!.content);
  }
}

/** The site's chat: from what is published only, and a number left in it is a message. */
describe('visitor chat', () => {
  const prisma = new PrismaClient();
  const model = new ScriptedModel();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const settings = async () =>
    (await http().get('/api/v1/visitor-chat/settings').set(bearer(admin)).expect(200))
      .body as ChatSettingsDto;
  const save = async (change: Partial<ChatSettingsDto>, status = 200) => {
    const { hasModel: _m, ...now } = await settings();
    return http()
      .put('/api/v1/visitor-chat/settings')
      .set(bearer(admin))
      .send({ ...now, ...change })
      .expect(status);
  };
  const ask = (text: string, more: object = {}) =>
    http()
      .post('/api/v1/site/chat')
      .send({ text, ...more });
  const page = (slug: string, title: string, text: string, more: object = {}) =>
    prisma.cmsPage.create({
      data: {
        slug,
        title,
        excerpt: text,
        searchText: `${title} ${text}`,
        blocks: [{ type: 'paragraph', text }],
        status: 'published',
        publishedAt: new Date('2027-01-01T00:00:00Z'),
        ...more,
      },
    });

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) => b.overrideProvider(MODEL_FROM).useValue(() => model));
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    const past = { publishedAt: new Date('2025-01-01T00:00:00Z') };
    const future = { publishedAt: new Date('2999-01-01T00:00:00Z') };
    await page('delivery', 'خدمه التوصيل', 'نوصل الطلبات خلال يومين', past);
    await page('secret', 'توصيل سري', 'مسوده لم تنشر', { status: 'draft', publishedAt: null });
    await page('later', 'توصيل مجدول', 'لم يحن وقته', future);
    await page('hidden', 'توصيل مخفي', 'صفحه مخفيه', { ...past, noindex: true });
  });
  beforeEach(() => {
    model.requests = [];
    model.tools = [];
    model.answer = 'نوصل إلى كل المدن.';
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('is off until the team turns it on', async () => {
    const off = await http().get('/api/v1/site/chat').expect(200);
    expect(off.body).toEqual({ chat: null });
    expect(code(await ask('مرحبا').expect(503))).toBe('CHAT_OFF');
    expect(model.requests).toHaveLength(0);

    await http().get('/api/v1/visitor-chat/settings').expect(401);
    await http().get('/api/v1/visitor-chat/chats').expect(401);
    const now = await settings();
    await http()
      .put('/api/v1/visitor-chat/settings')
      .set(bearer(viewer))
      .send({ ...now, enabled: true })
      .expect(403);
    await save({ enabled: true });
    const { chat } = (await http().get('/api/v1/site/chat?locale=en').expect(200))
      .body as ChatStatusDto;
    expect(chat).toMatchObject({ name: 'Assistant', whatsapp: null });
  });

  it('answers from what is published, never a draft or a hidden page', async () => {
    model.tools = [{ name: 'search_site', input: { query: 'التوصيل' } }];
    model.answer = 'انظر [التوصيل](/delivery).\n>> كم المدة؟';
    const answer = (await ask('هل عندكم توصيل؟', { page: '/delivery' }).expect(200))
      .body as ChatAnswerDto;
    expect(answer).toMatchObject({
      text: 'انظر [التوصيل](/delivery).',
      replies: ['كم المدة؟'],
      handover: false,
      contact: null,
      left: 19,
    });
    expect(model.found).toContain('خلال يومين');
    expect(model.found).not.toMatch(/سري|مجدول|مخفي/);
    expect(model.requests[0]!.system).toContain('They are reading the page “خدمه التوصيل”');

    // Read by its ref: the page that is live, and not the draft.
    const draft = await prisma.cmsPage.findFirstOrThrow({ where: { slug: 'secret' } });
    model.tools = [{ name: 'read_item', input: { ref: `pages:${draft.id}` } }];
    await ask('أكمل', { chatId: answer.chatId, token: answer.token }).expect(200);
    expect(model.found).toContain('Nothing published');
    // It remembers what was said, for its holder alone.
    expect(JSON.stringify(model.requests[0]!.messages)).toContain('هل عندكم توصيل؟');
    const other = (await ask('أكمل', { chatId: answer.chatId, token: 'chat_wrong' }).expect(200))
      .body as ChatAnswerDto;
    expect(other.chatId).not.toBe(answer.chatId);
  });

  it('keeps a number from the model, and makes a request of it', async () => {
    model.tools = [{ name: 'offer_contact', input: { about: 'يريد توصيلًا يوميًا', name: 'سارة' } }];
    model.answer = 'اضغط إرسال ويتصل بك أحدنا.';
    const answer = (
      await ask('أنا سارة، اتصلوا بي على ٠٥٥ ١٢٣ ٤٥٦٧', { page: '/delivery' }).expect(200)
    ).body as ChatAnswerDto;
    expect(answer).toMatchObject({
      handover: true,
      contact: { name: 'سارة', phone: '0551234567', about: 'يريد توصيلًا يوميًا' },
    });
    expect(JSON.stringify(model.requests)).not.toMatch(/0551234567|١٢٣/);

    const body = {
      name: 'سارة',
      phone: '٠٥٥١٢٣٤٥٦٧',
      about: 'يريد توصيلًا يوميًا',
      page: '/delivery',
      chatId: answer.chatId,
      token: answer.token,
      // rawasi:feature marketing
      source: { utmSource: 'snapchat', utmMedium: 'paid_social', utmCampaign: 'eid' },
      // rawasi:end marketing
    };
    const send = () => http().post('/api/v1/site/chat/request').send(body).expect(201);
    const { id } = (await send()).body as { id: string };
    // Pressed twice: one request.
    expect((await send()).body).toEqual({ id });
    const message = (await http().get(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(200))
      .body as Record<string, unknown>;
    expect(message).toMatchObject({
      name: 'سارة',
      mobile: '+966551234567',
      subject: 'محادثة الموقع',
      page: { title: 'خدمه التوصيل' },
      // rawasi:feature marketing
      source: { channel: 'snapchat', utmCampaign: 'eid' },
      // rawasi:end marketing
      // rawasi:feature follow-ups
      followUp: { isLate: false },
      // rawasi:end follow-ups
    });
    expect(message.body).toContain('كان في صفحة: خدمه التوصيل');
    expect(message.body).toContain('اتصلوا بي على ‹رقم›');
    // Asked once: it is not offered again.
    const next = (
      await ask('شكرًا، رقمي 0551234567', { chatId: answer.chatId, token: answer.token })
    ).body as ChatAnswerDto;
    expect(next.contact).toBeNull();
  });

  it('checks the mobile, and keeps nothing a robot sends', async () => {
    const send = (body: object) => http().post('/api/v1/site/chat/request').send(body);
    const wrong = await send({ name: 'سارة', phone: '12' }).expect(400);
    expect((wrong.body as ErrorBody).errors[0]!.field).toBe('phone');
    const before = await prisma.cmsMessage.count();
    await send({ name: 'روبوت', phone: '0551234567', website: 'x' }).expect(201);
    expect(await prisma.cmsMessage.count()).toBe(before);
  });

  it('shows the team what was asked, and lets those who may delete it', async () => {
    const list = async (query = '') =>
      (await http().get(`/api/v1/visitor-chat/chats${query}`).set(bearer(viewer)).expect(200))
        .body as { data: VisitorChatSummaryDto[]; meta: { total: number } };
    expect((await list()).meta.total).toBe(3);
    const [asked] = (await list('?kind=requested')).data;
    expect(asked).toMatchObject({ handedOver: true, message: { name: 'سارة' } });
    expect((await list(`?search=${encodeURIComponent('عندكم توصيل')}`)).meta.total).toBe(1);

    const chat = (
      await http().get(`/api/v1/visitor-chat/chats/${asked!.id}`).set(bearer(viewer)).expect(200)
    ).body as VisitorChatDto;
    expect(chat.messages.map((m) => m.role)).toEqual([
      'visitor',
      'assistant',
      'visitor',
      'assistant',
    ]);
    expect(JSON.stringify(chat)).not.toMatch(/0551234567|١٢٣/);
    const remove = (token: string) =>
      http().delete(`/api/v1/visitor-chat/chats/${asked!.id}`).set(bearer(token));
    await remove(viewer).expect(403);
    await remove(admin).expect(204);
    await http().get(`/api/v1/visitor-chat/chats/${asked!.id}`).set(bearer(viewer)).expect(404);
  });

  it('stops at the chat’s questions, the day’s and the month’s tokens', async () => {
    await save({ questionsPerChat: 2 }, 400);
    await prisma.visitorChat.deleteMany();
    await prisma.visitorChatCount.deleteMany();
    await save({ questionsPerChat: 3, questionsPerVisitor: 5, askAfter: 2 });
    // Straight to the service: the route's own limit a minute is another matter.
    const chats = app.get<IVisitorChatService>(VISITOR_CHAT_SERVICE);
    const said = (more: object = {}) =>
      chats.ask({ text: 'سؤال', locale: 'ar', ...more }, { ip: '203.0.113.7', userAgent: null });
    const refused = (why: string) => ({ response: { errors: [{ code: why }] } });
    const first = await said();
    const mine = { chatId: first.chatId, token: first.token };
    // The second: time to offer a call.
    expect(await said(mine)).toMatchObject({ handover: false, contact: { phone: null } });
    expect(await said(mine)).toMatchObject({ left: 0, contact: null });
    await expect(said(mine)).rejects.toMatchObject(refused('CHAT_ENOUGH'));
    await said();
    await expect(said()).rejects.toMatchObject(refused('CHAT_ENOUGH'));

    await save({ questionsPerVisitor: 500 });
    const limit = (halalas: number) =>
      http()
        .put('/api/v1/ai/usage/limits')
        .set(bearer(admin))
        .send({ total: null, features: [{ feature: 'visitor-chat', limit: halalas }] })
        .expect(200);
    const spent = (await limit(1)).body as AiUsageDto;
    expect(spent.features.find((f) => f.feature === 'visitor-chat')?.cost).toBeGreaterThan(0);
    await expect(said()).rejects.toMatchObject(refused('AI_LIMIT_REACHED'));
    expect((await http().get('/api/v1/site/chat').expect(200)).body).toEqual({ chat: null });
  });

  it('counts everyone’s day, and many questions at once each', async () => {
    await http()
      .put('/api/v1/ai/usage/limits')
      .set(bearer(admin))
      .send({ total: null, features: [{ feature: 'visitor-chat', limit: null }] })
      .expect(200);
    await prisma.visitorChatCount.deleteMany();
    await save({ questionsPerDay: 10, questionsPerVisitor: 3 });
    const chats = app.get<IVisitorChatService>(VISITOR_CHAT_SERVICE);
    const from = (ip: string, times: number) =>
      Array.from({ length: times }, () =>
        chats.ask({ text: 'سؤال', locale: 'ar' }, { ip, userAgent: null }),
      );
    const answered = (done: PromiseSettledResult<unknown>[]) =>
      done.filter((d) => d.status === 'fulfilled').length;
    expect(answered(await Promise.allSettled(from('203.0.113.1', 6)))).toBe(3);
    const others = [2, 3, 4, 5].flatMap((n) => from(`203.0.113.${n}`, 3));
    expect(answered(await Promise.allSettled(others))).toBe(7);
    // The address itself is nowhere.
    const kept = await prisma.visitorChat.findMany();
    expect(JSON.stringify([kept, await prisma.visitorChatCount.findMany()])).not.toContain('203.0');
  });

  it('is off with the whole site', async () => {
    await save({ questionsPerDay: 500, questionsPerVisitor: 500 });
    await prisma.cmsSettings.create({
      data: { name: { ar: 'أكمي' }, options: { closed: { enabled: true } } },
    });
    expect((await http().get('/api/v1/site/chat').expect(200)).body).toEqual({ chat: null });
    const chats = app.get<IVisitorChatService>(VISITOR_CHAT_SERVICE);
    await expect(
      chats.ask({ text: 'سؤال', locale: 'ar' }, { ip: '203.0.113.9', userAgent: null }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'CHAT_OFF' }] } });
  });

  it('forgets the chats of more than 90 days ago', async () => {
    await prisma.visitorChat.updateMany({ data: { lastAt: new Date('2025-01-01T00:00:00Z') } });
    const chats = app.get<IVisitorChatService>(VISITOR_CHAT_SERVICE);
    expect(await chats.prune()).toBeGreaterThan(0);
    expect(await prisma.visitorChat.count()).toBe(0);
  });
});
