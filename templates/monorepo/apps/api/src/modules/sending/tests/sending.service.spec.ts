import { LogSender, NotifyError } from '@rawasi/notify';
import { SecretBox, UrlNotAllowedError } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../../common/authority';
import { AppError } from '../../../common/error-codes';
import { loadEnv, type Env } from '../../../config/env';
import type { SendingSetting, SendingTest } from '../../../generated/prisma';
import { envWith, isMailHost, problemsOf } from '../common/services';
import type { ISendingRepository } from '../interfaces/sending.repository.interface';
import { SendingSettings } from '../sending-settings';
import { SendingService } from '../sending.service';
import { SendingTester } from '../sending.tester';

const NOW = new Date('2026-12-16T09:00:00Z');
const env = loadEnv({
  DATABASE_URL: 'postgresql://app:app@localhost:5432/app',
  JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
  SMS_DRIVER: 'taqnyat',
  SMS_API_KEY: 'server-key',
  SMS_SENDER: 'Server',
});
const box = new SecretBox({
  keys: { k1: Buffer.alloc(32, 7).toString('base64') },
  currentKeyId: 'k1',
});
const me: Actor = { userId: 'u1', isAdmin: true, permissions: [] };
const smtp = { host: 'smtp.example.com', port: '587', from: 'Acme <no-reply@example.com>' };
const fieldsOf = async (work: Promise<unknown>) =>
  work.then(
    (): unknown[] => [],
    (e: unknown) => (e instanceof AppError ? e.items.map((i) => i.field) : [e]),
  );

describe('email and SMS from the admin', () => {
  let rows: SendingSetting[];
  let tests: SendingTest[];
  let repo: ISendingRepository;
  let settings: SendingSettings;
  let send: ReturnType<typeof vi.fn>;
  let mailHost: ReturnType<typeof vi.fn<(host: string) => Promise<void>>>;
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit
  let service: SendingService;
  const usedWith: Env[] = [];

  beforeEach(() => {
    rows = [];
    tests = [];
    usedWith.length = 0;
    repo = {
      active: (s) => Promise.resolve(rows.find((r) => r.activeOf === s) ?? null),
      all: () => Promise.resolve(rows),
      use: (s, provider, data) => {
        rows = [
          ...rows
            .filter((r) => r.service !== s || r.provider !== provider)
            .map((r) => (r.service === s ? { ...r, activeOf: null } : r)),
          {
            ...{ service: s, provider, activeOf: s, secret: data.secret },
            values: data.values as SendingSetting['values'],
            ...{ createdAt: NOW, updatedAt: NOW },
          },
        ];
        return Promise.resolve();
      },
      release: (s) => {
        rows = rows.map((r) => (r.service === s ? { ...r, activeOf: null } : r));
        return Promise.resolve();
      },
      tests: () => Promise.resolve(tests),
      keepTest: (s, provider, { code, result, meta }, testedAt) => {
        tests = [{ service: s, provider, code, result, meta: meta ?? {}, testedAt }];
        return Promise.resolve();
      },
      forgetTest: (s) => {
        tests = tests.filter((x) => x.service !== s);
        return Promise.resolve();
      },
      person: vi
        .fn()
        .mockResolvedValue({ email: 'sara@example.com', mobile: '+966551234567', locale: 'ar' }),
    };
    settings = new SendingSettings(repo, box, env);
    send = vi.fn().mockResolvedValue({});
    const tester = new SendingTester();
    const sender = (used: Env) => {
      usedWith.push(used);
      return { provider: 'fake', send } as never;
    };
    tester.senders = { email: sender, sms: sender };
    mailHost = vi.fn<(host: string) => Promise<void>>().mockResolvedValue(undefined);
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
    service = new SendingService(
      repo,
      settings,
      tester,
      mailHost,
      // rawasi:feature audit
      audit as never,
      // rawasi:end audit
      env,
      () => NOW,
    );
  });

  it('shows who sends, and never a key', async () => {
    const [email, sms] = await service.list();
    expect(email).toMatchObject({ service: 'email', source: 'none', provider: null });
    expect(sms).toMatchObject({ source: 'server', provider: 'taqnyat', mayBeOff: true });
    await service.save('email', {
      provider: 'smtp',
      values: { ...smtp, password: 'a-long-password-9876' },
    });
    const [saved] = await service.list();
    expect(saved).toMatchObject({ source: 'admin', provider: 'smtp' });
    const fields = saved!.providers.find((p) => p.name === 'smtp')!.fields;
    expect(fields.find((f) => f.key === 'password')!.value).toBe('…9876');
    expect(JSON.stringify([saved, rows])).not.toContain('a-long-password');
    // rawasi:feature audit
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain('a-long-password');
    // rawasi:end audit
  });

  it('keeps a password left empty, but not for another server', async () => {
    await service.save('email', { provider: 'smtp', values: { ...smtp, password: 'first' } });
    await service.save('email', { provider: 'smtp', values: { ...smtp, port: '465' } });
    expect(await settings.env('email')).toMatchObject({ SMTP_PASS: 'first', SMTP_PORT: 465 });
    const moved = { provider: 'smtp', values: { ...smtp, host: 'smtp.else.com' } };
    expect(await fieldsOf(service.save('email', moved))).toEqual(['password']);
  });

  it('refuses what is missing, a mail server inside the network, and email turned off', async () => {
    expect(await fieldsOf(service.save('email', { provider: 'resend' }))).toEqual([
      'apiKey',
      'from',
    ]);
    mailHost.mockRejectedValue(new UrlNotAllowedError('x', 'private'));
    expect(await fieldsOf(service.save('email', { provider: 'smtp', values: smtp }))).toEqual([
      'host',
    ]);
    expect(await fieldsOf(service.save('email', { provider: 'none' }))).toEqual(['provider']);
    expect(rows).toEqual([]);
  });

  it('goes back to the server’s own, what was typed kept', async () => {
    await service.save('sms', { provider: 'none' });
    expect(await settings.env('sms')).toMatchObject({ SMS_DRIVER: 'none', SMS_API_KEY: undefined });
    expect(await service.release('sms')).toMatchObject({ source: 'server', provider: 'taqnyat' });
    expect(await settings.env('sms')).toBe(env);
    expect(rows).toHaveLength(1);
    expect([await settings.sends('email'), await settings.sends('sms')]).toEqual([false, true]);
  });

  it('tries what is in use and keeps how it went, until it changes', async () => {
    const went = await service.test('sms', {}, me);
    expect(went).toMatchObject({ result: 'ok', code: 'SMS_SENT', testedAt: NOW });
    expect(went.meta.to).not.toContain('5512345');
    expect(send.mock.calls[0]).toMatchObject([{ to: '+966551234567' }]);
    expect((await service.list())[1]!.lastTest).toMatchObject({ code: 'SMS_SENT' });
    await service.save('sms', { provider: 'unifonic', values: { apiKey: 'k', sender: 'Acme' } });
    expect((await service.list())[1]!.lastTest).toBeNull();
  });

  it('tries what is typed without keeping any of it', async () => {
    send.mockRejectedValue(new NotifyError('smtp', 'HTTP 401', false));
    const typed = { provider: 'smtp', values: { ...smtp, password: 'typed' } };
    expect(await service.test('email', typed, me)).toMatchObject({
      result: 'fail',
      code: 'SEND_FAILED',
      meta: { said: 'HTTP 401' },
    });
    expect(usedWith[0]).toMatchObject({ EMAIL_DRIVER: 'smtp', SMTP_PASS: 'typed' });
    expect([rows, tests]).toEqual([[], []]);
  });

  it('says when nothing goes out, or there is no mobile to send to', async () => {
    const tester = new SendingTester();
    tester.senders.email = () => new LogSender();
    const to = { email: 'a@example.com', mobile: null, locale: 'en' as const };
    expect(await tester.test('email', env, to)).toMatchObject({ code: 'PRETEND', result: 'warn' });
    expect(await tester.test('sms', env, to)).toMatchObject({ code: 'MOBILE_MISSING' });
    expect(await tester.test('email', { ...env, EMAIL_DRIVER: 'none' }, to)).toMatchObject({
      code: 'OFF',
      result: 'fail',
    });
  });

  it('does not open a key moved to another provider’s row, nor stop the start without a database', async () => {
    const { secret } = settings.sealed('sms', 'taqnyat', { apiKey: 'k' });
    expect(() =>
      settings.valuesOf({ service: 'sms', provider: 'unifonic', values: {}, secret }),
    ).toThrow();
    repo.active = () => Promise.reject(new Error('down'));
    await expect(settings.onModuleInit()).resolves.toBeUndefined();
  });
});

describe('what a provider asks for', () => {
  it('is checked field by field: no header slips in with the sender', () => {
    const wrong = (values: Record<string, string>) =>
      problemsOf('email', 'smtp', values).map((p) => p.field);
    expect(wrong(smtp)).toEqual([]);
    expect(wrong({ ...smtp, port: '22', from: 'nobody' })).toEqual(['port', 'from']);
    expect(wrong({ ...smtp, user: 'a\r\nb' })).toEqual(['user']);
  });

  it('takes a mail server on the internet, never one inside the network', () => {
    for (const host of ['smtp.example.com', 'smtp-relay.brevo.com', '203.0.114.7'])
      expect(isMailHost(host), host).toBe(true);
    for (const host of [
      'localhost',
      'postgres',
      '10.0.0.4',
      '169.254.169.254',
      'db.internal',
      '::1',
    ])
      expect(isMailHost(host), host).toBe(false);
  });

  it('leaves nothing of the server’s own between what the admin set', () => {
    expect(envWith(env, 'sms', 'msegat', { username: 'u', apiKey: 'k' })).toMatchObject({
      SMS_DRIVER: 'msegat',
      SMS_USERNAME: 'u',
      SMS_SENDER: undefined,
    });
  });
});
