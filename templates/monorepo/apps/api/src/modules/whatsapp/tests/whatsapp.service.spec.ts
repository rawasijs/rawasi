import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { WhatsAppService as WhatsAppSender } from '@rawasi/nest-whatsapp';
import { SecretBox } from '@rawasi/server';
import type { Env } from '../../../config/env';
import type {
  ConversationRow,
  IWhatsAppRepository,
  WhatsAppNumberRow,
} from '../interfaces/whatsapp.repository.interface';
import { sealContext } from '../whatsapp-graph';
import { WhatsAppService } from '../whatsapp.service';

const NOW = new Date('2026-12-19T09:00:00Z');
const box = new SecretBox({
  keys: { k: Buffer.alloc(32, 7).toString('base64') },
  currentKeyId: 'k',
});
const env = {
  WHATSAPP_API_VERSION: 'v21.0',
  WHATSAPP_APP_SECRET: 's',
  WHATSAPP_VERIFY_TOKEN: 'token-123',
} as Env;
const number = (over: Partial<WhatsAppNumberRow> = {}): WhatsAppNumberRow => ({
  organizationId: 'o1',
  phoneNumberId: '1065',
  displayPhone: '+966 11 000 0000',
  verifiedName: 'Sara Co',
  accessToken: box.seal('EAAG-token-0000000000', sealContext('o1')),
  connectedAt: NOW,
  ...over,
});
const conversation = (over: Partial<ConversationRow> = {}): ConversationRow => ({
  contact: '966551234567',
  contactName: 'سارة',
  lastMessageAt: NOW,
  lastText: 'مرحبا',
  lastDirection: 'in',
  unanswered: 1,
  lastInboundAt: new Date(NOW.getTime() - 3_600_000),
  ...over,
});
const meta = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('WhatsAppService', () => {
  let repo: { [K in keyof IWhatsAppRepository]: ReturnType<typeof vi.fn> };
  let sender: { sendText: ReturnType<typeof vi.fn>; sendTemplate: ReturnType<typeof vi.fn> };
  let graph: Mock<(url: string) => Promise<Response>>;
  let service: WhatsAppService;

  beforeEach(() => {
    repo = {
      numberOf: vi.fn().mockResolvedValue(null),
      numberByPhone: vi.fn().mockResolvedValue(null),
      saveNumber: vi.fn(),
      removeNumber: vi.fn().mockResolvedValue(true),
      conversations: vi.fn().mockResolvedValue({ rows: [conversation()], total: 1 }),
      conversation: vi.fn().mockResolvedValue(conversation()),
      thread: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      markSentBy: vi.fn(),
    };
    sender = {
      sendText: vi.fn().mockResolvedValue({ messageId: 'wamid.1' }),
      sendTemplate: vi.fn().mockResolvedValue({ messageId: 'wamid.2' }),
    };
    graph = vi.fn(() =>
      meta(200, { display_phone_number: '+966 11 000 0000', verified_name: 'Sara Co' }),
    );
    service = new WhatsAppService(
      repo as unknown as IWhatsAppRepository,
      sender as unknown as WhatsAppSender,
      box,
      env,
      () => NOW,
      graph as unknown as typeof fetch,
      // rawasi:feature audit
      { record: vi.fn(() => Promise.resolve()) },
      // rawasi:end audit
    );
  });

  it('connects a number Meta knows, its token sealed for that organization only', async () => {
    const res = await service.connect('o1', {
      phoneNumberId: '1065',
      accessToken: 'EAAG-token-0000000000',
    });
    expect(res).toMatchObject({
      connected: true,
      displayPhone: '+966 11 000 0000',
      webhookReady: true,
    });
    expect(String(graph.mock.calls[0]?.[0])).toContain('/v21.0/1065?fields=display_phone_number');
    const saved = repo.saveNumber.mock.calls[0]?.[0] as WhatsAppNumberRow;
    expect(saved.accessToken).not.toContain('EAAG');
    expect(box.open(saved.accessToken, sealContext('o1'))).toBe('EAAG-token-0000000000');
    expect(() => box.open(saved.accessToken, sealContext('o2'))).toThrow();
    expect(JSON.stringify(res)).not.toContain('EAAG');
  });

  it('refuses a number Meta refuses, and one another organization has', async () => {
    graph.mockImplementationOnce(() =>
      meta(401, { error: { code: 190, message: 'Invalid token' } }),
    );
    await expect(
      service.connect('o1', { phoneNumberId: '1065', accessToken: 'EAAG-wrong-000000000' }),
    ).rejects.toMatchObject({ items: [{ code: 'WHATSAPP_NUMBER_REFUSED', meta: { code: 190 } }] });
    repo.numberByPhone.mockResolvedValue(number({ organizationId: 'o2' }));
    await expect(
      service.connect('o1', { phoneNumberId: '1065', accessToken: 'EAAG-token-0000000000' }),
    ).rejects.toMatchObject({ items: [{ code: 'WHATSAPP_NUMBER_TAKEN' }] });
    expect(repo.saveNumber).not.toHaveBeenCalled();
  });

  it('says whether free text may go: the customer wrote within 24 hours', async () => {
    repo.conversations.mockResolvedValue({
      rows: [conversation(), conversation({ contact: '966500000000', lastInboundAt: new Date(0) })],
      total: 2,
    });
    const page = await service.conversations('o1', { page: 1, limit: 20 });
    expect(page.data.map((c) => c.canReply)).toEqual([true, false]);
    expect(page.data[0]).not.toHaveProperty('lastInboundAt');
  });

  it('sends from the organization’s own number, and keeps who sent it', async () => {
    repo.numberOf.mockResolvedValue(number());
    await service.send('o1', '+966551234567', { text: 'أهلاً' }, 'u1');
    expect(sender.sendText).toHaveBeenCalledWith('+966551234567', 'أهلاً', {
      from: '1065',
      now: NOW,
    });
    expect(repo.markSentBy).toHaveBeenCalledWith('o1', 'wamid.1', 'u1');
    await service.send('o1', '966551234567', { template: 'order_ready', params: ['A-12'] }, 'u1');
    expect(sender.sendTemplate).toHaveBeenCalledWith(
      '+966551234567',
      'order_ready',
      'ar',
      ['A-12'],
      { from: '1065', now: NOW },
    );
  });

  it('refuses to send without a number, or to a number that is not one', async () => {
    await expect(service.send('o1', '966551234567', { text: 'x' }, 'u1')).rejects.toMatchObject({
      items: [{ code: 'WHATSAPP_NOT_CONNECTED' }],
    });
    await expect(service.send('o1', 'abc', { text: 'x' }, 'u1')).rejects.toMatchObject({
      items: [{ code: 'VALIDATION_ERROR', field: 'contact' }],
    });
    expect(sender.sendText).not.toHaveBeenCalled();
  });

  it('disconnects a connected number only', async () => {
    await expect(service.disconnect('o1')).rejects.toMatchObject({
      items: [{ code: 'WHATSAPP_NOT_CONNECTED' }],
    });
    repo.numberOf.mockResolvedValue(number());
    await service.disconnect('o1');
    expect(repo.removeNumber).toHaveBeenCalledWith('o1');
  });
});
