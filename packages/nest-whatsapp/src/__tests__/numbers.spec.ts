import 'reflect-metadata';
import { createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { setupApp } from '@rawasi/nest-common';
import {
  ACCESS_TOKEN_VERIFIER,
  AuthenticationGuard,
  PermissionsGuard,
  type Principal,
} from '@rawasi/nest-auth';
import type { ApiErrorBody } from '@rawasi/shared';
import type { InboundMessage } from '@rawasi/whatsapp';
import type { StoredMessage, WhatsAppStore } from '../options';
import { WhatsAppModule } from '../whatsapp.module';
import { WhatsAppService } from '../whatsapp.service';

type Row = StoredMessage & { phoneNumberId: string };

/** Keeps each message with its business number, and answers per number when asked. */
class NumberedStore implements WhatsAppStore {
  rows: Row[] = [];
  readonly asked: (string | undefined)[] = [];
  saveInbound(m: InboundMessage) {
    this.rows.push({
      id: m.messageId,
      phoneNumberId: m.phoneNumberId,
      waMessageId: m.messageId,
      direction: 'in',
      contact: m.from,
      contactName: m.name ?? null,
      type: m.type,
      text: m.text,
      media: null,
      status: null,
      at: m.at,
    });
    return Promise.resolve(true);
  }
  saveOutbound(m: { phoneNumberId: string; waMessageId: string; to: string; at: Date }) {
    this.rows.push({
      id: m.waMessageId,
      phoneNumberId: m.phoneNumberId,
      waMessageId: m.waMessageId,
      direction: 'out',
      contact: m.to.replace(/^\+/, ''),
      contactName: null,
      type: 'text',
      text: null,
      media: null,
      status: 'sent',
      at: m.at,
    });
    return Promise.resolve();
  }
  applyStatus() {
    return Promise.resolve(false);
  }
  lastInboundAt(contact: string, phoneNumberId?: string) {
    this.asked.push(phoneNumberId);
    const ins = this.rows
      .filter(
        (r) =>
          r.contact === contact &&
          r.direction === 'in' &&
          (!phoneNumberId || r.phoneNumberId === phoneNumberId),
      )
      .map((r) => r.at.getTime());
    return Promise.resolve(ins.length ? new Date(Math.max(...ins)) : null);
  }
  conversations(q: { phoneNumberId?: string }) {
    const rows = this.rows.filter((r) => !q.phoneNumberId || r.phoneNumberId === q.phoneNumberId);
    return Promise.resolve({ data: [], total: rows.length });
  }
  thread(contact: string, q: { phoneNumberId?: string }) {
    const data = this.rows.filter(
      (r) => r.contact === contact && (!q.phoneNumberId || r.phoneNumberId === q.phoneNumberId),
    );
    return Promise.resolve({ data, total: data.length });
  }
}

const APP_SECRET = 'app-secret';
const store = new NumberedStore();
const graph = vi.fn(() =>
  Promise.resolve(new Response(JSON.stringify({ messages: [{ id: 'wamid.out' }] }))),
);
const accounts: Record<string, string> = { pn1: 'tok1', pn2: 'tok2' };
let app: INestApplication;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      WhatsAppModule.forRoot({
        store,
        appSecret: APP_SECRET,
        verifyToken: 'verify-me',
        inbox: false,
        account: (id) =>
          accounts[id]
            ? { phoneNumberId: id, accessToken: accounts[id], apiVersion: 'v21.0' }
            : null,
        fetch: graph,
      }),
    ],
    providers: [
      {
        provide: ACCESS_TOKEN_VERIFIER,
        useValue: {
          verify: (): Principal => ({
            type: 'user',
            id: 'a1',
            userId: 'a1',
            permissions: ['whatsapp:view', 'whatsapp:send'],
          }),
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

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const service = () => app.get(WhatsAppService);
const code = (e: unknown) =>
  (e as { getResponse?: () => ApiErrorBody }).getResponse?.().errors[0]?.code ??
  (e as { code?: string }).code;

/** The customer writes to the business number `pn`, at `at` (seconds). */
const writes = (pn: string, at: number) => {
  const raw = JSON.stringify({
    entry: [
      {
        changes: [
          {
            value: {
              metadata: { phone_number_id: pn },
              messages: [
                {
                  from: '966551234567',
                  id: `in-${pn}-${at}`,
                  timestamp: String(at),
                  type: 'text',
                  text: { body: 'مرحبا' },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  return request(server())
    .post('/api/whatsapp/webhook')
    .set('content-type', 'application/json')
    .set(
      'x-hub-signature-256',
      `sha256=${createHmac('sha256', APP_SECRET).update(raw).digest('hex')}`,
    )
    .send(raw)
    .expect(200);
};

describe('several business numbers', () => {
  it('serves only the webhook when the project keeps its own inbox', async () => {
    await request(server())
      .get('/api/whatsapp/conversations')
      .set('authorization', 'Bearer x')
      .expect(404);
    await request(server())
      .get('/api/whatsapp/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-me', 'hub.challenge': '7' })
      .expect(200);
  });

  it('opens the 24 hours for the number the customer wrote to, not another', async () => {
    const now = new Date();
    await writes('pn1', Math.floor(now.getTime() / 1000) - 60);
    await expect(
      service().sendText('+966551234567', 'أهلاً', { from: 'pn1', now }),
    ).resolves.toEqual({
      messageId: 'wamid.out',
    });
    const refused = await service()
      .sendText('+966551234567', 'أهلاً', { from: 'pn2', now })
      .catch((e: unknown) => e);
    expect(code(refused)).toBe('WHATSAPP_WINDOW_CLOSED');
    expect(store.asked).toEqual(['pn1', 'pn2']);
  });

  it('refuses a send that names no number when there is no default', async () => {
    const refused = await service()
      .sendText('+966551234567', 'x')
      .catch((e: unknown) => e);
    expect(code(refused)).toBe('NOT_FOUND');
  });

  it('reads one number’s inbox and conversation', async () => {
    await writes('pn2', Math.floor(Date.now() / 1000));
    expect(
      (await service().conversations({ page: 1, limit: 20, phoneNumberId: 'pn2' })).total,
    ).toBe(1);
    expect(
      (await service().thread('+966551234567', { page: 1, limit: 20, phoneNumberId: 'pn1' })).total,
    ).toBe(2);
  });
});
