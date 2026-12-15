import 'reflect-metadata';
import { createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupApp } from '@rawasi/nest-common';
import {
  ACCESS_TOKEN_VERIFIER,
  AuthenticationGuard,
  PermissionsGuard,
  type Principal,
} from '@rawasi/nest-auth';
import type { ApiErrorBody } from '@rawasi/shared';
import type { InboundMessage, InboundStatus } from '@rawasi/whatsapp';
import type { ConversationSummary, StoredMessage, WhatsAppStore } from '../options';
import { WhatsAppModule } from '../whatsapp.module';
import { WhatsAppService } from '../whatsapp.service';

class MemoryStore implements WhatsAppStore {
  rows: StoredMessage[] = [];
  saveInbound(m: InboundMessage) {
    if (this.rows.some((r) => r.waMessageId === m.messageId)) return Promise.resolve(false);
    this.rows.push({
      id: m.messageId,
      waMessageId: m.messageId,
      direction: 'in',
      contact: m.from,
      contactName: m.name ?? null,
      type: m.type,
      text: m.text,
      media: m.media ?? null,
      status: null,
      at: m.at,
    });
    return Promise.resolve(true);
  }
  saveOutbound(m: {
    phoneNumberId: string;
    waMessageId: string;
    to: string;
    type: string;
    text?: string | null;
    at: Date;
  }) {
    this.rows.push({
      id: m.waMessageId,
      waMessageId: m.waMessageId,
      direction: 'out',
      contact: m.to.replace(/^\+/, ''),
      contactName: null,
      type: m.type,
      text: m.text ?? null,
      media: null,
      status: 'sent',
      at: m.at,
    });
    return Promise.resolve();
  }
  applyStatus(s: InboundStatus) {
    const r = this.rows.find((x) => x.waMessageId === s.messageId);
    if (!r) return Promise.resolve(false);
    r.status = s.status;
    return Promise.resolve(true);
  }
  lastInboundAt(contact: string) {
    const ins = this.rows
      .filter((r) => r.contact === contact && r.direction === 'in')
      .map((r) => r.at.getTime());
    return Promise.resolve(ins.length ? new Date(Math.max(...ins)) : null);
  }
  conversations(q: { page: number; limit: number }) {
    const contacts = [...new Set(this.rows.map((r) => r.contact))];
    const data: ConversationSummary[] = contacts.map((c) => {
      const msgs = this.rows
        .filter((r) => r.contact === c)
        .sort((a, b) => b.at.getTime() - a.at.getTime());
      const last = msgs[0]!;
      return {
        contact: c,
        contactName: msgs.find((m) => m.contactName)?.contactName ?? null,
        lastMessageAt: last.at,
        lastText: last.text,
        lastDirection: last.direction,
        unanswered:
          msgs.findIndex((m) => m.direction === 'out') === -1
            ? msgs.length
            : msgs.findIndex((m) => m.direction === 'out'),
      };
    });
    return Promise.resolve({
      data: data.slice((q.page - 1) * q.limit, q.page * q.limit),
      total: data.length,
    });
  }
  thread(contact: string, q: { page: number; limit: number }) {
    const all = this.rows
      .filter((r) => r.contact === contact)
      .sort((a, b) => b.at.getTime() - a.at.getTime());
    return Promise.resolve({
      data: all.slice((q.page - 1) * q.limit, q.page * q.limit),
      total: all.length,
    });
  }
}

const APP_SECRET = 'app-secret';
const store = new MemoryStore();
const graph = vi.fn();
const onMessage = vi.fn();
const onStatus = vi.fn();
let app: INestApplication;

const sign = (raw: string) =>
  `sha256=${createHmac('sha256', APP_SECRET).update(raw).digest('hex')}`;
const webhook = (messages: unknown[], statuses: unknown[] = []) =>
  JSON.stringify({
    entry: [
      {
        changes: [
          {
            value: {
              metadata: { phone_number_id: 'pn1' },
              contacts: [{ wa_id: '966551234567', profile: { name: 'سارة' } }],
              messages,
              statuses,
            },
          },
        ],
      },
    ],
  });
const textMsg = (id: string, at: number, body: string) => ({
  from: '966551234567',
  id,
  timestamp: String(at),
  type: 'text',
  text: { body },
});

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      WhatsAppModule.forRoot({
        store,
        appSecret: APP_SECRET,
        verifyToken: 'verify-me',
        defaultPhoneNumberId: 'pn1',
        account: (id) =>
          id === 'pn1' ? { phoneNumberId: 'pn1', accessToken: 'tok', apiVersion: 'v21.0' } : null,
        onMessage: async (m, ctx) => {
          onMessage(m);
          if (m.text === 'ping') await ctx.reply('pong');
        },
        onStatus,
        fetch: graph as typeof fetch,
      }),
    ],
    providers: [
      {
        provide: ACCESS_TOKEN_VERIFIER,
        useValue: {
          verify: (t: string): Principal | null =>
            ({
              agent: {
                type: 'user',
                id: 'a1',
                userId: 'a1',
                permissions: ['whatsapp:view', 'whatsapp:send'],
              } as Principal,
              viewer: {
                type: 'user',
                id: 'v1',
                userId: 'v1',
                permissions: ['whatsapp:view'],
              } as Principal,
            })[t] ?? null,
        },
      },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ rawBody: true, logger: false });
  setupApp(app);
  await app.init();
});
afterAll(() => app.close());
beforeEach(() => {
  graph.mockReset();
  graph.mockResolvedValue(
    new Response(JSON.stringify({ messages: [{ id: `wamid.out.${Math.random()}` }] })),
  );
  onMessage.mockReset();
});

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const post = (raw: string, sig = sign(raw)) =>
  request(server())
    .post('/api/whatsapp/webhook')
    .set('content-type', 'application/json')
    .set('x-hub-signature-256', sig)
    .send(raw);
const code = (r: request.Response) => (r.body as ApiErrorBody).errors[0]?.code;

describe('webhook', () => {
  it('answers Meta’s challenge only with the right token', async () => {
    expect(
      (
        await request(server())
          .get('/api/whatsapp/webhook')
          .query({
            'hub.mode': 'subscribe',
            'hub.verify_token': 'verify-me',
            'hub.challenge': '1234',
          })
          .expect(200)
      ).text,
    ).toBe('1234');
    await request(server())
      .get('/api/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '1' })
      .expect(403);
  });

  it('refuses a body without a valid signature', async () => {
    const raw = webhook([textMsg('m0', 1765700000, 'x')]);
    expect(code(await post(raw, 'sha256=forged').expect(401))).toBe('UNAUTHENTICATED');
    expect(onMessage).not.toHaveBeenCalled();
  });

  it('stores a message once, calls the hook, and lets it reply', async () => {
    const now = Math.floor(Date.now() / 1000);
    const raw = webhook([textMsg('m1', now, 'ping')]);
    expect((await post(raw).expect(200)).body).toEqual({ messages: 1, statuses: 0 });
    expect((await post(raw).expect(200)).body).toEqual({ messages: 0, statuses: 0 });
    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(JSON.parse((graph.mock.calls[0]?.[1] as RequestInit).body as string)).toMatchObject({
      to: '966551234567',
      text: { body: 'pong' },
    });
  });

  it('applies delivery statuses and calls onStatus', async () => {
    const out = store.rows.find((r) => r.direction === 'out')!;
    const raw = webhook(
      [],
      [
        {
          id: out.waMessageId,
          status: 'read',
          recipient_id: '966551234567',
          timestamp: '1765700100',
        },
      ],
    );
    expect((await post(raw).expect(200)).body).toEqual({ messages: 0, statuses: 1 });
    expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ status: 'read' }));
  });

  it('keeps answering 200 when the project hook throws', async () => {
    onMessage.mockImplementationOnce(() => {
      throw new Error('crm down');
    });
    await post(webhook([textMsg('m2', Math.floor(Date.now() / 1000), 'hello')])).expect(200);
  });
});

describe('inbox and sending', () => {
  it('needs sign-in and permission', async () => {
    await request(server()).get('/api/whatsapp/conversations').expect(401);
    await request(server())
      .post('/api/whatsapp/conversations/966551234567/messages')
      .set('authorization', 'Bearer viewer')
      .send({ text: 'x' })
      .expect(403);
  });

  it('lists conversations and a thread', async () => {
    const list = await request(server())
      .get('/api/whatsapp/conversations')
      .set('authorization', 'Bearer viewer')
      .expect(200);
    expect(list.body).toMatchObject({
      meta: { total: 1 },
      data: [{ contact: '966551234567', contactName: 'سارة' }],
    });
    const thread = await request(server())
      .get('/api/whatsapp/conversations/966551234567/messages?limit=2')
      .set('authorization', 'Bearer viewer')
      .expect(200);
    expect((thread.body as { data: unknown[] }).data).toHaveLength(2);
    await request(server())
      .get('/api/whatsapp/conversations/abc/messages')
      .set('authorization', 'Bearer viewer')
      .expect(400);
  });

  it('sends free text inside the 24 hours', async () => {
    const res = await request(server())
      .post('/api/whatsapp/conversations/966551234567/messages')
      .set('authorization', 'Bearer agent')
      .send({ text: 'أهلاً سارة' })
      .expect(201);
    expect((res.body as { messageId: string }).messageId).toMatch(/^wamid/);
  });

  it('refuses free text outside the 24 hours and sends a template instead', async () => {
    const r = await request(server())
      .post('/api/whatsapp/conversations/966500000000/messages')
      .set('authorization', 'Bearer agent')
      .send({ text: 'hi' })
      .expect(409);
    expect(code(r)).toBe('WHATSAPP_WINDOW_CLOSED');
    await request(server())
      .post('/api/whatsapp/conversations/966500000000/messages')
      .set('authorization', 'Bearer agent')
      .send({ template: 'order_ready', language: 'ar', params: ['A-12'] })
      .expect(201);
    expect(JSON.parse((graph.mock.calls[0]?.[1] as RequestInit).body as string)).toMatchObject({
      type: 'template',
      template: { name: 'order_ready' },
    });
  });

  it('validates the body and reports Meta refusals by code', async () => {
    await request(server())
      .post('/api/whatsapp/conversations/966551234567/messages')
      .set('authorization', 'Bearer agent')
      .send({})
      .expect(400);
    graph.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 131026, message: 'Undeliverable' } }), {
        status: 400,
      }),
    );
    const r = await request(server())
      .post('/api/whatsapp/conversations/966551234567/messages')
      .set('authorization', 'Bearer agent')
      .send({ text: 'x' })
      .expect(502);
    expect((r.body as ApiErrorBody).errors[0]).toMatchObject({
      code: 'WHATSAPP_SEND_FAILED',
      meta: { code: 131026 },
    });
  });

  it('is injectable for the project’s own code', () => {
    expect(app.get(WhatsAppService)).toBeInstanceOf(WhatsAppService);
  });
});
