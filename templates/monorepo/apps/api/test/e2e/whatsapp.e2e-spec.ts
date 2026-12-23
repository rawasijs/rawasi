import { createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WHATSAPP_GRAPH } from '../../src/modules/whatsapp/whatsapp-graph';
import {
  bearer,
  createTestApp,
  OTHER_ORGANIZATION_ID,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

type Conversation = {
  contact: string;
  contactName: string | null;
  unanswered: number;
  canReply: boolean;
};
type Message = {
  direction: 'in' | 'out';
  text: string | null;
  status: string | null;
  sentBy: { name: string } | null;
};
type Page<T> = { data: T[]; meta: { total: number } };

const PHONE_ID = '106540352242922';
const TOKEN = 'EAAG-test-organization-token';
const CUSTOMER = '966551234567';
const BASE = '/api/v1/whatsapp';

let sentCount = 0;
/** Meta's Graph API, standing in: knows one number and one token, and accepts every message. */
const urlOf = (input: string | URL | Request) =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
const graph = vi.fn((input: string | URL | Request, init?: RequestInit) => {
  const url = urlOf(input);
  const auth = new Headers(init?.headers).get('authorization');
  if (auth !== `Bearer ${TOKEN}`)
    return Promise.resolve(
      new Response(
        JSON.stringify({ error: { code: 190, message: 'Invalid OAuth access token' } }),
        {
          status: 401,
        },
      ),
    );
  if (url.includes('?fields='))
    return Promise.resolve(
      new Response(
        JSON.stringify({ display_phone_number: '+966 11 234 5678', verified_name: 'Test Org' }),
      ),
    );
  return Promise.resolve(
    new Response(JSON.stringify({ messages: [{ id: `wamid.out.${++sentCount}` }] })),
  );
});

/** A webhook body Meta would send for this number, signed with the app's secret. */
const signed = (value: Record<string, unknown>) => {
  const raw = JSON.stringify({ entry: [{ changes: [{ value, field: 'messages' }] }] });
  const signature = createHmac('sha256', 'e2e-whatsapp-app-secret').update(raw).digest('hex');
  return { raw, signature: `sha256=${signature}` };
};
const inbound = (id: string, text: string, phoneNumberId = PHONE_ID) =>
  signed({
    metadata: { phone_number_id: phoneNumberId },
    contacts: [{ wa_id: CUSTOMER, profile: { name: 'سارة' } }],
    messages: [
      {
        from: CUSTOMER,
        id,
        timestamp: String(Math.floor(Date.now() / 1000)),
        type: 'text',
        text: { body: text },
      },
    ],
  });

/** Each organization's WhatsApp number and conversations (`/whatsapp`), and Meta's webhook. */
describe('whatsapp', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let owner: string;
  let viewer: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const webhook = ({ raw, signature }: { raw: string; signature: string }) =>
    http()
      .post(`${BASE}/webhook`)
      .set('content-type', 'application/json')
      .set('x-hub-signature-256', signature)
      .send(raw);

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) => b.overrideProvider(WHATSAPP_GRAPH).useValue(graph));
    owner = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
  beforeEach(() => {
    graph.mockClear();
  });

  it('connects the organization’s number once Meta knows it, and never shows its token', async () => {
    await http().get(`${BASE}/number`).expect(401);
    expect((await http().get(`${BASE}/number`).set(bearer(owner)).expect(200)).body).toMatchObject({
      connected: false,
      webhookReady: true,
      webhookPath: '/api/v1/whatsapp/webhook',
    });
    await http()
      .put(`${BASE}/number`)
      .set(bearer(viewer))
      .send({ phoneNumberId: PHONE_ID, accessToken: TOKEN })
      .expect(403);
    await http().put(`${BASE}/number`).set(bearer(owner)).send({ phoneNumberId: 'x' }).expect(400);
    const refused = await http()
      .put(`${BASE}/number`)
      .set(bearer(owner))
      .send({ phoneNumberId: PHONE_ID, accessToken: 'EAAG-a-wrong-token-0000' })
      .expect(422);
    expect(code(refused)).toBe('WHATSAPP_NUMBER_REFUSED');
    const connected = await http()
      .put(`${BASE}/number`)
      .set(bearer(owner))
      .send({ phoneNumberId: PHONE_ID, accessToken: TOKEN })
      .expect(200);
    expect(connected.body).toMatchObject({
      connected: true,
      phoneNumberId: PHONE_ID,
      displayPhone: '+966 11 234 5678',
      verifiedName: 'Test Org',
    });
    expect(JSON.stringify(connected.body)).not.toContain(TOKEN);
    const stored = await prisma.whatsAppNumber.findFirstOrThrow();
    expect(stored.accessToken).not.toContain(TOKEN);
    // Another organization cannot take the same number.
    const taken = await http()
      .put(`${BASE}/number`)
      .set(bearer(other, OTHER_ORGANIZATION_ID))
      .send({ phoneNumberId: PHONE_ID, accessToken: TOKEN })
      .expect(409);
    expect(code(taken)).toBe('WHATSAPP_NUMBER_TAKEN');
  });

  it('answers Meta’s check and keeps only signed messages for a number it knows', async () => {
    const check = await http()
      .get(`${BASE}/webhook`)
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'e2e-verify-token',
        'hub.challenge': '42',
      })
      .expect(200);
    expect(check.text).toBe('42');
    const message = inbound('wamid.in.1', 'هل الطلب جاهز؟');
    await webhook({ raw: message.raw, signature: 'sha256=forged' }).expect(401);
    expect((await webhook(message).expect(200)).body).toEqual({ messages: 1, statuses: 0 });
    // Meta redelivers; a number nobody connected is dropped.
    expect((await webhook(message).expect(200)).body).toEqual({ messages: 0, statuses: 0 });
    expect((await webhook(inbound('wamid.in.x', 'hi', '999')).expect(200)).body).toEqual({
      messages: 0,
      statuses: 0,
    });
  });

  it('lists the organization’s conversations, and no other organization sees them', async () => {
    await http().get(`${BASE}/conversations`).expect(401);
    const page = (await http().get(`${BASE}/conversations`).set(bearer(owner)).expect(200))
      .body as Page<Conversation>;
    expect(page.data).toEqual([
      expect.objectContaining({
        contact: CUSTOMER,
        contactName: 'سارة',
        unanswered: 1,
        canReply: true,
      }),
    ]);
    // «سارة» by the start of her name, in either language, and by the start of her number.
    for (const [search, total] of [
      ['سار', 1],
      ['Sarah', 1],
      ['+96655', 1],
      ['Khalid', 0],
      ['😀', 0],
    ] as const) {
      const found = (
        await http().get(`${BASE}/conversations`).query({ search }).set(bearer(owner)).expect(200)
      ).body as Page<Conversation>;
      expect(found.meta.total, search).toBe(total);
    }
    const theirs = (
      await http()
        .get(`${BASE}/conversations`)
        .set(bearer(other, OTHER_ORGANIZATION_ID))
        .expect(200)
    ).body as Page<Conversation>;
    expect(theirs.meta.total).toBe(0);
    await http()
      .get(`${BASE}/conversations/${CUSTOMER}`)
      .set(bearer(other, OTHER_ORGANIZATION_ID))
      .expect(404);
    await http().get(`${BASE}/conversations/abc/messages`).set(bearer(owner)).expect(400);
  });

  it('replies from the organization’s number with its token, and keeps who replied', async () => {
    await http()
      .post(`${BASE}/conversations/${CUSTOMER}/messages`)
      .set(bearer(viewer))
      .send({ text: 'x' })
      .expect(403);
    await http()
      .post(`${BASE}/conversations/${CUSTOMER}/messages`)
      .set(bearer(owner))
      .send({ text: 'نعم، جاهز' })
      .expect(201);
    const [url, init] = graph.mock.calls[0]!;
    expect(urlOf(url)).toContain(`/v21.0/${PHONE_ID}/messages`);
    expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${TOKEN}`);
    const thread = (
      await http().get(`${BASE}/conversations/${CUSTOMER}/messages`).set(bearer(owner)).expect(200)
    ).body as Page<Message>;
    expect(thread.data.map((m) => [m.direction, m.text])).toEqual([
      ['out', 'نعم، جاهز'],
      ['in', 'هل الطلب جاهز؟'],
    ]);
    expect(thread.data[0]?.sentBy).not.toBeNull();
    const conversation = (
      await http().get(`${BASE}/conversations/+${CUSTOMER}`).set(bearer(owner)).expect(200)
    ).body as Conversation;
    expect(conversation.unanswered).toBe(0);
  });

  it('moves a message’s status forward only', async () => {
    const out = await prisma.whatsAppMessage.findFirstOrThrow({ where: { direction: 'out' } });
    const status = (s: string) =>
      signed({
        metadata: { phone_number_id: PHONE_ID },
        statuses: [
          {
            id: out.waMessageId,
            status: s,
            recipient_id: CUSTOMER,
            timestamp: String(Math.floor(Date.now() / 1000)),
          },
        ],
      });
    expect((await webhook(status('read')).expect(200)).body).toEqual({ messages: 0, statuses: 1 });
    expect((await webhook(status('delivered')).expect(200)).body).toEqual({
      messages: 0,
      statuses: 0,
    });
    expect((await prisma.whatsAppMessage.findUniqueOrThrow({ where: { id: out.id } })).status).toBe(
      'read',
    );
  });

  it('refuses free text to someone who has not written, and sends a template instead', async () => {
    const closed = await http()
      .post(`${BASE}/conversations/966500000000/messages`)
      .set(bearer(owner))
      .send({ text: 'مرحبا' })
      .expect(409);
    expect(code(closed)).toBe('WHATSAPP_WINDOW_CLOSED');
    const sentTemplate = await http()
      .post(`${BASE}/conversations/966500000000/messages`)
      .set(bearer(owner))
      .send({ template: 'order_ready', language: 'ar', params: ['A-12'] });
    expect(sentTemplate.status).toBe(201);
    expect(JSON.parse(graph.mock.calls.at(-1)?.[1]?.body as string)).toMatchObject({
      type: 'template',
      template: { name: 'order_ready' },
    });
  });

  it('cannot send without a number; disconnecting keeps the conversations', async () => {
    const none = await http()
      .post(`${BASE}/conversations/${CUSTOMER}/messages`)
      .set(bearer(other, OTHER_ORGANIZATION_ID))
      .send({ template: 'order_ready', language: 'ar' })
      .expect(409);
    expect(code(none)).toBe('WHATSAPP_NOT_CONNECTED');
    await http().delete(`${BASE}/number`).set(bearer(viewer)).expect(403);
    await http().delete(`${BASE}/number`).set(bearer(owner)).expect(204);
    await http().delete(`${BASE}/number`).set(bearer(owner)).expect(409);
    expect(await prisma.whatsAppNumber.count()).toBe(0);
    expect(
      (
        (await http().get(`${BASE}/conversations`).set(bearer(owner)).expect(200))
          .body as Page<Conversation>
      ).meta.total,
    ).toBe(2);
  });
});
