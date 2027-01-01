import { describe, expect, it, vi } from 'vitest';
import {
  ExpoPush,
  FourJawalySms,
  LogSender,
  MsegatSms,
  ResendEmail,
  SmtpEmail,
  TaqnyatSms,
  UnifonicSms,
  WhatsAppCloud,
} from '../drivers';
import { post } from '../http';
import { Notifier, type DeliveryRecord } from '../notifier';
import { smsLength } from '../sms';
import { maskRecipient, renderEmail, renderText, type NotificationTemplate } from '../templates';
import { NotifyError } from '../types';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const sent = (f: ReturnType<typeof vi.fn>) => {
  const [url, init] = f.mock.calls[0] as [
    string,
    RequestInit & { headers: Record<string, string> },
  ];
  return { url, headers: init.headers, body: init.body as string };
};

describe('SMS drivers', () => {
  it('Unifonic: form body without the plus, refusal read from the answer', async () => {
    const f = vi
      .fn()
      .mockResolvedValue(json({ success: true, data: { MessageID: 42, Status: 'Sent' } }));
    const r = await new UnifonicSms({ appSid: 'sid', senderId: 'Brand' }, { fetch: f }).send({
      to: '+966551234567',
      body: 'رمزك 1234',
    });
    expect(r.providerMessageId).toBe('42');
    const { url, body } = sent(f);
    expect(url).toBe('https://el.cloud.unifonic.com/rest/SMS/messages');
    expect(new URLSearchParams(body).get('Recipient')).toBe('966551234567');
    const refused = vi.fn().mockResolvedValue(json({ success: 'false', errorCode: 'ER-01' }));
    await expect(
      new UnifonicSms({ appSid: 's', senderId: 'b' }, { fetch: refused }).send({
        to: '+966551234567',
        body: 'x',
      }),
    ).rejects.toMatchObject({ reason: 'refused (ER-01)', retriable: false });
  });
  it('Taqnyat: bearer and JSON recipients', async () => {
    const f = vi.fn().mockResolvedValue(json({ messageId: 7 }));
    await new TaqnyatSms({ token: 't', sender: 'Brand' }, { fetch: f }).send({
      to: '+966551234567',
      body: 'hi',
    });
    expect(sent(f).headers.authorization).toBe('Bearer t');
    expect(JSON.parse(sent(f).body)).toEqual({
      recipients: ['966551234567'],
      body: 'hi',
      sender: 'Brand',
    });
  });
  it('Msegat: code 1 means sent', async () => {
    const ok = vi.fn().mockResolvedValue(json({ code: '1' }));
    await expect(
      new MsegatSms({ userName: 'u', apiKey: 'k', sender: 'B' }, { fetch: ok }).send({
        to: '+966551234567',
        body: 'x',
      }),
    ).resolves.toEqual({});
    const bad = vi.fn().mockResolvedValue(json({ code: 'M0002' }));
    await expect(
      new MsegatSms({ userName: 'u', apiKey: 'k', sender: 'B' }, { fetch: bad }).send({
        to: '+966551234567',
        body: 'x',
      }),
    ).rejects.toBeInstanceOf(NotifyError);
  });
  it('refuses a number that is not international without calling', async () => {
    const f = vi.fn();
    await expect(
      new TaqnyatSms({ token: 't', sender: 'B' }, { fetch: f }).send({
        to: '0551234567',
        body: 'x',
      }),
    ).rejects.toMatchObject({ retriable: false });
    expect(f).not.toHaveBeenCalled();
  });
  it('marks 5xx and timeouts retriable, 4xx not', async () => {
    const s = (f: unknown) =>
      new TaqnyatSms({ token: 't', sender: 'B' }, { fetch: f as typeof fetch }).send({
        to: '+966551234567',
        body: 'x',
      });
    await expect(s(vi.fn().mockResolvedValue(json({}, 503)))).rejects.toMatchObject({
      retriable: true,
    });
    await expect(s(vi.fn().mockResolvedValue(json({}, 401)))).rejects.toMatchObject({
      retriable: false,
    });
    await expect(
      s(vi.fn().mockRejectedValue(Object.assign(new Error('t'), { name: 'TimeoutError' }))),
    ).rejects.toMatchObject({ reason: 'timeout', retriable: true });
  });
});

describe('4Jawaly', () => {
  const config = { apiKey: 'k3yAbCdEf123456', apiSecret: 's3cretGhIjK789012', sender: 'MyStore' };
  const otp = { to: '+966501234567', body: 'رمز الدخول: 482913، صالح 5 دقائق.' };
  const SENT = {
    job_id: '5fe7523a-9d19-11ed-9d34-0242a377a9c7',
    inserted_numbers: 1,
    error_numbers: [],
    code: 200,
    message: 'api.success_operation',
  };
  const call = (f: ReturnType<typeof vi.fn>, index = 0) =>
    f.mock.calls[index] as [string, RequestInit & { headers: Record<string, string> }];

  it('posts JSON with the key pair in a Basic header and the number without its plus', async () => {
    const f = vi.fn().mockResolvedValue(json(SENT));
    const r = await new FourJawalySms(config, { fetch: f }).send(otp);
    expect(r.providerMessageId).toBe(SENT.job_id);
    const [url, init] = call(f);
    expect(url).toBe('https://api-sms.4jawaly.com/api/v1/account/area/sms/send');
    expect(init.method).toBe('POST');
    expect(init.headers.authorization).toBe(
      `Basic ${Buffer.from('k3yAbCdEf123456:s3cretGhIjK789012').toString('base64')}`,
    );
    expect(init.headers['user-agent']).toBeTruthy();
    expect(JSON.parse(init.body as string)).toEqual({
      messages: [{ text: otp.body, numbers: ['966501234567'], sender: 'MyStore' }],
    });
    expect(url).not.toContain(config.apiKey);
  });

  it('finds the job id where the documented answer puts it, inside the message', async () => {
    const f = vi.fn().mockResolvedValue(
      json({
        inserted_numbers: 1,
        message: { job_id: 'job-in-message' },
        error_numbers: [],
        code: 200,
      }),
    );
    await expect(new FourJawalySms(config, { fetch: f }).send(otp)).resolves.toEqual({
      providerMessageId: 'job-in-message',
    });
  });

  it('keeps 4Jawaly’s own words when it refuses the number, with HTTP 200', async () => {
    const f = vi.fn().mockResolvedValue(
      json({
        inserted_numbers: 0,
        error_numbers: [
          { number: '966501234567', error: 'Number does not match the provided country.' },
        ],
        code: 200,
        message: 'api.success_operation',
      }),
    );
    await expect(new FourJawalySms(config, { fetch: f }).send(otp)).rejects.toMatchObject({
      message: '4jawaly: refused (number): Number does not match the provided country.',
      retriable: false,
    });
  });

  it('names refused keys by 4Jawaly’s code and words, never the secret', async () => {
    const f = vi.fn().mockResolvedValue(json({ code: 401, message: 'Unauthenticated.' }, 401));
    const failure = new FourJawalySms(config, { fetch: f }).send(otp);
    await expect(failure).rejects.toThrow('4jawaly: refused (code 401): Unauthenticated.');
    await expect(failure).rejects.not.toThrow(config.apiSecret);
  });

  it('says when the answer is not JSON, retriable when 4Jawaly is failing', async () => {
    const f = vi.fn().mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(new FourJawalySms(config, { fetch: f }).send(otp)).rejects.toMatchObject({
      reason: 'HTTP 502 without a JSON body',
      retriable: true,
    });
  });

  it('keeps the start of a long answer, never half an emoji, which no database keeps', async () => {
    const said = 'x'.repeat(189);
    const f = vi.fn().mockResolvedValue(new Response(`${said}😀`, { status: 500 }));
    await expect(
      post('gateway', 'https://sms.example.com', { headers: {}, body: '{}' }, { fetch: f }),
    ).rejects.toMatchObject({ reason: `HTTP 500: ${said}😀` });
    const longer = vi.fn().mockResolvedValue(new Response(`${'x'.repeat(199)}😀`, { status: 500 }));
    await expect(
      post('gateway', 'https://sms.example.com', { headers: {}, body: '{}' }, { fetch: longer }),
    ).rejects.toMatchObject({ reason: `HTTP 500: ${'x'.repeat(199)}` });
  });

  it('asks nothing of 4Jawaly for a number that is not international', async () => {
    const f = vi.fn();
    await expect(
      new FourJawalySms(config, { fetch: f }).send({ to: '0501234567', body: 'x' }),
    ).rejects.toThrow('not an international number');
    expect(f).not.toHaveBeenCalled();
  });

  describe('the connection test', () => {
    const senders = (list: unknown[]) =>
      vi
        .fn()
        .mockResolvedValue(
          json({ code: 200, message: 'api.success_operation', items: { data: list } }),
        );

    it('passes when the sender is on the account and active, sending nothing', async () => {
      const f = senders([{ sender_name: 'MyStore', status: 1 }]);
      await expect(new FourJawalySms(config, { fetch: f }).checkSender()).resolves.toBeUndefined();
      expect(call(f)[0]).toBe('https://api-sms.4jawaly.com/api/v1/account/area/senders');
    });

    it('names the account’s senders when the one given is not among them', async () => {
      const f = senders([{ sender_name: 'Other', status: 1 }]);
      await expect(new FourJawalySms(config, { fetch: f }).checkSender()).rejects.toThrow(
        'the keys work, but "MyStore" is not a sender name on this account (it has: Other)',
      );
    });

    it('says when the sender is there but not active yet', async () => {
      const f = senders([{ sender_name: 'mystore', status: 2 }]);
      await expect(new FourJawalySms(config, { fetch: f }).checkSender()).rejects.toThrow(
        'is not active yet',
      );
    });

    it('fails with 4Jawaly’s words when the keys are refused', async () => {
      const f = vi.fn().mockResolvedValue(json({ code: 401, message: 'Unauthenticated.' }, 401));
      await expect(new FourJawalySms(config, { fetch: f }).checkSender()).rejects.toThrow(
        'Unauthenticated.',
      );
    });

    it('asks again by GET when the list does not take a POST', async () => {
      const f = vi
        .fn()
        .mockResolvedValueOnce(json({ message: 'Method not allowed' }, 405))
        .mockResolvedValueOnce(json({ code: 200, data: [{ sender_name: 'MyStore', status: 1 }] }));
      await expect(new FourJawalySms(config, { fetch: f }).checkSender()).resolves.toBeUndefined();
      expect(call(f, 1)[1].method).toBe('GET');
      expect(call(f, 1)[1].body).toBeUndefined();
    });
  });
});

describe('WhatsApp, email and push drivers', () => {
  it('WhatsApp Cloud: approved template with body params', async () => {
    const f = vi.fn().mockResolvedValue(json({ messages: [{ id: 'wamid.1' }] }));
    const r = await new WhatsAppCloud(
      { phoneNumberId: '123', accessToken: 'tok', apiVersion: 'v21.0' },
      { fetch: f },
    ).send({ to: '+966551234567', template: 'order_ready', language: 'ar', params: ['A-12'] });
    expect(r.providerMessageId).toBe('wamid.1');
    expect(sent(f).url).toBe('https://graph.facebook.com/v21.0/123/messages');
    expect(JSON.parse(sent(f).body)).toMatchObject({
      to: '966551234567',
      template: {
        name: 'order_ready',
        language: { code: 'ar' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: 'A-12' }] }],
      },
    });
  });
  it('Resend: from, to, subject, html and text', async () => {
    const f = vi.fn().mockResolvedValue(json({ id: 'em_1' }));
    await new ResendEmail(
      { apiKey: 're_x', from: 'App <no-reply@example.com>' },
      { fetch: f },
    ).send({ to: 'a@example.invalid', subject: 's', html: '<p>h</p>', text: 'h' });
    expect(JSON.parse(sent(f).body)).toMatchObject({ to: ['a@example.invalid'], subject: 's' });
  });
  it('Resend: attachments as base64, with their type', async () => {
    const f = vi.fn().mockResolvedValue(json({ id: 'em_2' }));
    await new ResendEmail({ apiKey: 're_x', from: 'a@example.invalid' }, { fetch: f }).send({
      to: 'b@example.invalid',
      subject: 's',
      html: 'h',
      text: 'h',
      attachments: [
        {
          filename: 'INV-1.pdf',
          content: new Uint8Array([37, 80]),
          contentType: 'application/pdf',
        },
      ],
    });
    expect(JSON.parse(sent(f).body)).toMatchObject({
      attachments: [{ filename: 'INV-1.pdf', content: 'JVA=', content_type: 'application/pdf' }],
    });
  });
  it('Expo push: one message per token; a ticket error fails', async () => {
    const f = vi.fn().mockResolvedValue(json({ data: [{ status: 'ok', id: 'x' }] }));
    await new ExpoPush({}, { fetch: f }).send({
      tokens: ['ExponentPushToken[a]'],
      title: 't',
      body: 'b',
    });
    expect(JSON.parse(sent(f).body)).toHaveLength(1);
    const bad = vi
      .fn()
      .mockResolvedValue(
        json({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] }),
      );
    await expect(
      new ExpoPush({}, { fetch: bad }).send({ tokens: ['x'], title: 't', body: 'b' }),
    ).rejects.toMatchObject({ reason: 'DeviceNotRegistered' });
  });
});

describe('templates', () => {
  it('fills values and refuses a missing one', () => {
    expect(renderText('Hi {{ name }}, code {{code}}', { name: 'Sara', code: 1234 })).toBe(
      'Hi Sara, code 1234',
    );
    expect(() => renderText('{{x}}', {})).toThrow(/missing: x/);
  });
  it('builds an RTL email with escaped values', () => {
    const e = renderEmail(
      { subject: { ar: 'طلبك {{id}}' }, body: { ar: 'مرحبا {{name}}\n\nشكراً' } },
      { id: 'A1', name: '<b>سارة</b>' },
      'ar',
      { brandName: 'متجر', footer: { ar: 'الرياض' } },
    );
    // A1 is Latin inside Arabic: isolated so it keeps its place.
    expect(e.subject).toBe('طلبك \u2068A1\u2069');
    expect(e.html).toContain('dir="rtl"');
    expect(e.html).toContain('&lt;b&gt;سارة&lt;/b&gt;');
    expect(e.text).toBe('مرحبا \u2068<b>سارة</b>\u2069\n\nشكراً\n\nالرياض');
  });
  it('isolates what the sentence would scramble: <bdi> in HTML, FSI … PDI in text', () => {
    expect(renderText('الفاتورة {{n}} صدرت', { n: 'INV-2026-000001' }, false, 'rtl')).toBe(
      'الفاتورة \u2068INV-2026-000001\u2069 صدرت',
    );
    expect(renderText('اتصل على {{m}}', { m: '+966 55 123 4567' }, true, 'rtl')).toBe(
      'اتصل على <bdi>+966 55 123 4567</bdi>',
    );
    expect(renderText('رمزك {{c}}', { c: 482913 }, false, 'rtl')).toBe('رمزك 482913');
    expect(renderText('Hello {{name}}', { name: 'سارة' }, false, 'ltr')).toBe(
      'Hello \u2068سارة\u2069',
    );
    const plain = renderEmail(
      { subject: { ar: 'طلبك {{id}}' }, body: { ar: '{{id}}' } },
      { id: 'A1' },
      'ar',
      { brandName: 'متجر' },
      false,
    );
    expect(plain.subject).toBe('طلبك A1');
  });
  it('counts an SMS the way the network bills it', () => {
    expect(smsLength('Your code is 482913')).toEqual({ encoding: 'gsm7', units: 19, segments: 1 });
    expect(smsLength('x'.repeat(161))).toEqual({ encoding: 'gsm7', units: 161, segments: 2 });
    expect(smsLength('€'.repeat(80)).units).toBe(160);
    expect(smsLength('ب'.repeat(70))).toEqual({ encoding: 'ucs2', units: 70, segments: 1 });
    expect(smsLength('ب'.repeat(71)).segments).toBe(2);
    expect(smsLength('ب'.repeat(135)).segments).toBe(3);
    expect(smsLength('🙂').units).toBe(2);
    expect(smsLength('').segments).toBe(1);
  });
  it('masks addresses for logs', () => {
    expect(maskRecipient('sara@example.com')).toBe('s***@example.com');
    expect(maskRecipient('+966551234567')).toBe('+9665*****567');
  });
});

describe('Notifier', () => {
  const template: NotificationTemplate = {
    key: 'order.ready',
    email: {
      subject: { ar: 'طلبك جاهز', en: 'Your order is ready' },
      body: { ar: 'الطلب {{id}} جاهز', en: 'Order {{id}} is ready' },
    },
    sms: { body: { ar: 'الطلب {{id}} جاهز' } },
    whatsapp: { template: 'order_ready', language: { ar: 'ar', en: 'en_US' }, params: ['id'] },
    inApp: { title: { ar: 'طلب جاهز' }, body: { ar: '{{id}}' }, link: '/orders/{{id}}' },
  };
  const recipient = {
    userId: 'u1',
    email: 'sara@example.com',
    phone: '+966551234567',
    locale: 'en' as const,
  };

  it('sends on every channel it can and logs each attempt masked', async () => {
    const email = new LogSender();
    const sms = new LogSender();
    const inApp = { create: vi.fn().mockResolvedValue({ providerMessageId: 'n1' }) };
    const log: DeliveryRecord[] = [];
    const n = new Notifier({
      templates: [template],
      email,
      sms,
      inApp,
      layout: { brandName: 'Shop' },
      log: { record: (r) => Promise.resolve(void log.push(r)) },
    });
    const out = await n.notify({ templateKey: 'order.ready', recipient, vars: { id: 'A1' } });
    expect(out.map((r) => `${r.channel}:${r.status}${r.reason ? `:${r.reason}` : ''}`)).toEqual([
      'email:sent',
      'sms:sent',
      'whatsapp:skipped:channel_not_configured',
      'in_app:sent',
    ]);
    expect(email.sent[0]).toMatchObject({ to: 'sara@example.com', subject: 'Your order is ready' });
    expect(inApp.create).toHaveBeenCalledWith(expect.objectContaining({ link: '/orders/A1' }));
    expect(log.map((r) => r.recipient)).toContain('+9665*****567');
  });
  it('logs what an SMS costs, and refuses one past the limit', async () => {
    const sms = new LogSender();
    const log: DeliveryRecord[] = [];
    const n = new Notifier({
      templates: [template],
      sms,
      smsMaxSegments: 1,
      layout: { brandName: 'Shop' },
      log: { record: (r) => Promise.resolve(void log.push(r)) },
    });
    const ar = { ...recipient, locale: 'ar' as const };
    await n.notify({
      templateKey: 'order.ready',
      recipient: ar,
      vars: { id: '١٢' },
      channels: ['sms'],
    });
    expect(log[0]).toMatchObject({ channel: 'sms', status: 'sent', segments: 1 });
    const out = await n.notify({
      templateKey: 'order.ready',
      recipient: ar,
      vars: { id: 'ب'.repeat(80) },
      channels: ['sms'],
    });
    expect(out[0]).toMatchObject({ status: 'failed', reason: 'sms_too_long', segments: 2 });
    expect(sms.sent).toHaveLength(1);
  });
  it('records a missing value in an SMS as a failure, not a throw', async () => {
    const n = new Notifier({
      templates: [template],
      sms: new LogSender(),
      layout: { brandName: 'Shop' },
    });
    const out = await n.notify({
      templateKey: 'order.ready',
      recipient,
      vars: {},
      channels: ['sms'],
    });
    expect(out[0]).toMatchObject({ channel: 'sms', status: 'failed', retriable: false });
  });
  it('sends attachments with the email only', async () => {
    const email = new LogSender();
    const sms = new LogSender();
    const n = new Notifier({ templates: [template], email, sms, layout: { brandName: 'Shop' } });
    const pdf = {
      filename: 'A1.pdf',
      content: new Uint8Array([1]),
      contentType: 'application/pdf',
    };
    await n.notify({
      templateKey: 'order.ready',
      recipient,
      vars: { id: 'A1' },
      attachments: [pdf],
    });
    expect(email.sent[0]).toMatchObject({ attachments: [pdf] });
    expect(sms.sent[0]).not.toHaveProperty('attachments');
  });
  it('keeps what the notification was about with every attempt', async () => {
    const log: DeliveryRecord[] = [];
    const n = new Notifier({
      templates: [template],
      sms: new LogSender(),
      layout: { brandName: 'Shop' },
      log: { record: (r) => Promise.resolve(void log.push(r)) },
    });
    const out = await n.notify({
      templateKey: 'order.ready',
      recipient,
      vars: { id: 'A1' },
      channels: ['sms'],
      subject: { type: 'order', id: 'A1' },
    });
    expect(out).toMatchObject([
      { channel: 'sms', status: 'sent', subjectType: 'order', subjectId: 'A1' },
    ]);
    expect(log[0]).toMatchObject({ subjectType: 'order', subjectId: 'A1' });
  });

  it('respects preferences and channel limits', async () => {
    const sms = new LogSender();
    const n = new Notifier({
      templates: [template],
      sms,
      email: new LogSender(),
      layout: { brandName: 'S' },
      allows: (_u, _k, c) => c !== 'email',
    });
    const out = await n.notify({
      templateKey: 'order.ready',
      recipient,
      vars: { id: 'A1' },
      channels: ['email', 'sms'],
    });
    expect(out.map((r) => `${r.channel}:${r.status}`)).toEqual(['email:skipped', 'sms:sent']);
  });
  it('keeps going when one channel fails and never throws', async () => {
    const failing = {
      provider: 'taqnyat',
      send: vi.fn().mockRejectedValue(new NotifyError('taqnyat', 'HTTP 503', true)),
    };
    const email = new LogSender();
    const n = new Notifier({
      templates: [template],
      sms: failing,
      email,
      layout: { brandName: 'S' },
    });
    const out = await n.notify({
      templateKey: 'order.ready',
      recipient,
      vars: { id: 'A1' },
      channels: ['sms', 'email'],
    });
    expect(out).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ channel: 'sms', status: 'failed', retriable: true }),
        expect.objectContaining({ channel: 'email', status: 'sent' }),
      ]),
    );
  });
  it('skips a channel the person has no address for, and fails a missing template value without retry', async () => {
    const n = new Notifier({
      templates: [template],
      sms: new LogSender(),
      layout: { brandName: 'S' },
    });
    expect(
      (
        await n.notify({
          templateKey: 'order.ready',
          recipient: { locale: 'ar' },
          vars: { id: 'A' },
          channels: ['sms'],
        })
      )[0]?.reason,
    ).toBe('no_address');
    expect(
      (await n.notify({ templateKey: 'order.ready', recipient, vars: {}, channels: ['sms'] }))[0],
    ).toMatchObject({ status: 'failed', retriable: false });
    await expect(n.notify({ templateKey: 'nope', recipient, vars: {} })).rejects.toThrow(/Unknown/);
  });
});

describe('SmtpEmail', () => {
  // Port 1: nothing listens there.
  const smtp = new SmtpEmail({ host: '127.0.0.1', port: 1, from: 'App <no-reply@example.com>' });
  const message = { subject: 's', html: '<p>h</p>', text: 't' };

  it('tries again when nothing answers, never an address that is not one', async () => {
    const failed = (to: string) => smtp.send({ ...message, to }).catch((e: unknown) => e);
    expect(await failed('sara@example.com')).toMatchObject({ retriable: true });
    const refused = await failed('sara@example.com extra words');
    expect(refused).toBeInstanceOf(NotifyError);
    expect(refused).toMatchObject({ retriable: false });
  });
});
