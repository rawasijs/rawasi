import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { canReplyFreely, WhatsAppClient, WhatsAppError } from '../client';
import {
  isNewerStatus,
  parseWebhook,
  verifySubscription,
  verifyWebhookSignature,
} from '../inbound';
import { downloadMedia } from '../media';

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
const config = (f: unknown) => ({
  phoneNumberId: '123',
  accessToken: 'tok',
  apiVersion: 'v21.0',
  fetch: f as typeof fetch,
});
const bodyOf = (f: ReturnType<typeof vi.fn>, i = 0) =>
  JSON.parse((f.mock.calls[i]?.[1] as RequestInit).body as string) as Record<string, unknown>;

describe('WhatsAppClient', () => {
  it('sends text to the number without the plus', async () => {
    const f = vi.fn().mockResolvedValue(json({ messages: [{ id: 'wamid.1' }] }));
    expect(await new WhatsAppClient(config(f)).sendText('+966551234567', 'مرحبا')).toEqual({
      messageId: 'wamid.1',
    });
    expect(f.mock.calls[0]?.[0]).toBe('https://graph.facebook.com/v21.0/123/messages');
    expect(bodyOf(f)).toMatchObject({
      messaging_product: 'whatsapp',
      to: '966551234567',
      type: 'text',
      text: { body: 'مرحبا' },
    });
  });
  it('uses buttons for up to 3 choices and a list beyond', async () => {
    const f = vi.fn().mockResolvedValue(json({ messages: [{ id: 'x' }] }));
    const c = new WhatsAppClient(config(f));
    await c.sendChoices('+966551234567', 'اختر', [
      { id: 'yes', title: 'نعم' },
      { id: 'no', title: 'لا' },
    ]);
    await c.sendChoices(
      '+966551234567',
      'اختر الفرع',
      ['a', 'b', 'c', 'd'].map((id) => ({ id, title: `فرع ${id}` })),
      { listButton: 'الفروع' },
    );
    expect(bodyOf(f, 0)).toMatchObject({
      interactive: {
        type: 'button',
        action: { buttons: [{ reply: { id: 'yes' } }, { reply: { id: 'no' } }] },
      },
    });
    expect(bodyOf(f, 1)).toMatchObject({
      interactive: {
        type: 'list',
        action: {
          button: 'الفروع',
          sections: [{ rows: expect.arrayContaining([{ id: 'd', title: 'فرع d' }]) as unknown }],
        },
      },
    });
  });
  it('drops the caption for audio and keeps a document file name', async () => {
    const f = vi.fn().mockResolvedValue(json({ messages: [{ id: 'x' }] }));
    const c = new WhatsAppClient(config(f));
    await c.sendMedia('+966551234567', 'audio', { id: 'm1' }, { caption: 'x' });
    await c.sendMedia(
      '+966551234567',
      'document',
      { link: 'https://example.com/a.pdf' },
      { caption: 'فاتورة', filename: 'a.pdf' },
    );
    expect(bodyOf(f, 0)).toMatchObject({ audio: { id: 'm1' } });
    expect((bodyOf(f, 0).audio as Record<string, unknown>).caption).toBeUndefined();
    expect(bodyOf(f, 1)).toMatchObject({
      document: { link: 'https://example.com/a.pdf', caption: 'فاتورة', filename: 'a.pdf' },
    });
  });
  it('reports Graph errors with their code and whether to retry', async () => {
    const f = vi
      .fn()
      .mockResolvedValue(json({ error: { code: 131047, message: 'Re-engagement message' } }, 400));
    await expect(
      new WhatsAppClient(config(f)).sendText('+966551234567', 'x'),
    ).rejects.toMatchObject({ code: 131047, retriable: false });
    const busy = vi.fn().mockResolvedValue(json({ error: { code: 4 } }, 429));
    await expect(
      new WhatsAppClient(config(busy)).sendText('+966551234567', 'x'),
    ).rejects.toMatchObject({ retriable: true });
  });
  it('knows the 24-hour window', () => {
    const now = new Date('2026-12-14T12:00:00Z');
    expect(canReplyFreely(new Date('2026-12-13T13:00:00Z'), now)).toBe(true);
    expect(canReplyFreely(new Date('2026-12-13T11:00:00Z'), now)).toBe(false);
    expect(canReplyFreely(null, now)).toBe(false);
  });
});

describe('inbound', () => {
  it('answers the subscription challenge only with the right token', () => {
    expect(
      verifySubscription(
        { 'hub.mode': 'subscribe', 'hub.verify_token': 'v', 'hub.challenge': '42' },
        'v',
      ),
    ).toBe('42');
    expect(
      verifySubscription(
        { 'hub.mode': 'subscribe', 'hub.verify_token': 'x', 'hub.challenge': '42' },
        'v',
      ),
    ).toBeNull();
  });
  it('checks the signature over the raw body', () => {
    const raw = '{"entry":[]}';
    const sig = `sha256=${createHmac('sha256', 'app-secret').update(raw).digest('hex')}`;
    expect(verifyWebhookSignature(raw, sig, 'app-secret')).toBe(true);
    expect(verifyWebhookSignature(`${raw} `, sig, 'app-secret')).toBe(false);
    expect(verifyWebhookSignature(raw, undefined, 'app-secret')).toBe(false);
    // No secret set: a signature made with none is not Meta's.
    const none = `sha256=${createHmac('sha256', '').update(raw).digest('hex')}`;
    expect(verifyWebhookSignature(raw, none, '')).toBe(false);
  });
  it('flattens messages of every kind and statuses', () => {
    const body = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: '123' },
                contacts: [{ wa_id: '966551234567', profile: { name: 'سارة' } }],
                messages: [
                  {
                    from: '966551234567',
                    id: 'm1',
                    timestamp: '1765700000',
                    type: 'text',
                    text: { body: 'السلام عليكم' },
                  },
                  {
                    from: '966551234567',
                    id: 'm2',
                    timestamp: '1765700001',
                    type: 'image',
                    image: { id: 'media1', mime_type: 'image/jpeg', caption: 'الصورة' },
                  },
                  {
                    from: '966551234567',
                    id: 'm3',
                    timestamp: '1765700002',
                    type: 'interactive',
                    interactive: {
                      type: 'button_reply',
                      button_reply: { id: 'yes', title: 'نعم' },
                    },
                    context: { id: 'out1' },
                  },
                  {
                    from: '966551234567',
                    id: 'm4',
                    timestamp: '1765700003',
                    type: 'location',
                    location: { latitude: 24.7, longitude: 46.6, name: 'المكتب' },
                  },
                  {
                    from: '966551234567',
                    id: 'm5',
                    timestamp: '1765700004',
                    type: 'reaction',
                    reaction: { message_id: 'out1', emoji: '👍' },
                  },
                  { from: '966551234567', id: 'm6', timestamp: '1765700005', type: 'order' },
                ],
                statuses: [
                  {
                    id: 'out1',
                    status: 'read',
                    recipient_id: '966551234567',
                    timestamp: '1765700006',
                  },
                  {
                    id: 'out2',
                    status: 'failed',
                    recipient_id: '9665',
                    timestamp: '1765700007',
                    errors: [{ code: 131026, title: 'Undeliverable' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const events = parseWebhook(body);
    expect(events[0]).toMatchObject({
      kind: 'message',
      phoneNumberId: '123',
      name: 'سارة',
      type: 'text',
      text: 'السلام عليكم',
      at: new Date(1765700000 * 1000),
    });
    expect(events[1]).toMatchObject({
      type: 'image',
      text: 'الصورة',
      media: { id: 'media1', mimeType: 'image/jpeg' },
    });
    expect(events[2]).toMatchObject({
      type: 'interactive',
      text: 'نعم',
      choiceId: 'yes',
      contextMessageId: 'out1',
    });
    expect(events[3]).toMatchObject({
      type: 'location',
      location: { latitude: 24.7, longitude: 46.6 },
    });
    expect(events[4]).toMatchObject({ type: 'reaction', emoji: '👍', contextMessageId: 'out1' });
    expect(events[5]).toMatchObject({ type: 'unsupported', text: '[order]' });
    expect(events[6]).toMatchObject({ kind: 'status', status: 'read', messageId: 'out1' });
    expect(events[7]).toMatchObject({ status: 'failed', error: { code: 131026 } });
  });
  it('ignores junk and keeps statuses moving forward', () => {
    expect(parseWebhook(null)).toEqual([]);
    expect(parseWebhook({ entry: [{ changes: [{ value: {} }] }] })).toEqual([]);
    expect(isNewerStatus('read', 'delivered')).toBe(false);
    expect(isNewerStatus('sent', 'read')).toBe(true);
    expect(isNewerStatus(null, 'sent')).toBe(true);
  });
});

describe('downloadMedia', () => {
  it('downloads from a Meta host with the token', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          url: 'https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1',
          mime_type: 'image/jpeg',
          file_size: 3,
        }),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3])));
    const m = await downloadMedia(config(f), 'media1');
    expect(m).toMatchObject({ mimeType: 'image/jpeg' });
    expect(m.bytes).toEqual(new Uint8Array([1, 2, 3]));
    expect(
      (f.mock.calls[1]?.[1] as { headers: Record<string, string> }).headers.authorization,
    ).toBe('Bearer tok');
  });
  it('refuses a link that is not Meta’s and a file that is too big', async () => {
    const evil = vi.fn().mockResolvedValue(json({ url: 'https://evil.example.com/x' }));
    await expect(downloadMedia(config(evil), 'm')).rejects.toBeInstanceOf(WhatsAppError);
    const big = vi.fn().mockResolvedValue(json({ url: 'https://x.fbcdn.net/a', file_size: 50 }));
    await expect(downloadMedia(config(big), 'm', { maxBytes: 10 })).rejects.toMatchObject({
      reason: 'media too large',
    });
  });
});
