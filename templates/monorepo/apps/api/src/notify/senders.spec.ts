import { Logger } from '@nestjs/common';
import { LogSender } from '@rawasi/notify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env';
// rawasi:feature accounts
import type { IntegrationSettings } from '../modules/integrations/integration-settings';
import { ChosenEmail, ChosenSms, NoSender } from './senders';
// rawasi:end accounts
import { ConsoleSender, emailSender, smsSender } from './senders';

afterEach(() => vi.restoreAllMocks());

describe('ConsoleSender', () => {
  it('prints an email with its link, and a text with its code, in the terminal', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const sender = new ConsoleSender();
    expect(
      await sender.send({
        to: 'sara@example.com',
        subject: 'دعوة',
        html: '<p>…</p>',
        text: 'افتح الرابط: http://localhost:5173/invite#t',
      }),
    ).toEqual({ providerMessageId: 'console-1' });
    expect(await sender.send({ to: '+966551234567', body: 'رمزك 123456' })).toEqual({
      providerMessageId: 'console-2',
    });
    expect(log.mock.calls.map(([line]) => line as string)).toEqual([
      'Email to sara@example.com: دعوة\nافتح الرابط: http://localhost:5173/invite#t',
      'SMS to +966551234567: رمزك 123456',
    ]);
  });
});

describe('the drivers', () => {
  it('give the console sender for console, and keep log in memory', () => {
    expect(emailSender({ EMAIL_DRIVER: 'console' } as Env)).toBeInstanceOf(ConsoleSender);
    expect(smsSender({ SMS_DRIVER: 'console' } as Env)).toBeInstanceOf(ConsoleSender);
    expect(emailSender({ EMAIL_DRIVER: 'log' } as Env)).toBeInstanceOf(LogSender);
  });
});
// rawasi:feature accounts

describe('what the admin sets', () => {
  const email = { to: 'sara@example.com', subject: 's', html: 'h', text: 't' };
  const text = { to: '+966551234567', body: 'b' };
  const settings = (env: Partial<Env> | null, name: string | null = null) =>
    ({
      chosen: vi.fn().mockResolvedValue(env),
      nameOf: () => name,
    }) as unknown as IntegrationSettings;

  it('sends through the server’s own until something is set, then through that', async () => {
    const server = new LogSender();
    await new ChosenEmail(settings(null), server).send(email);
    expect(server.sent).toEqual([email]);
    expect(new ChosenEmail(settings(null), server).provider).toBe('log');

    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const chosen = new ChosenEmail(settings({ EMAIL_DRIVER: 'console' }, 'console'), server);
    await chosen.send(email);
    expect(log).toHaveBeenCalledOnce();
    expect(server.sent).toHaveLength(1);
    expect(chosen.provider).toBe('console');
  });

  it('refuses, saying why, when a service is off: never as if it went out', async () => {
    expect(emailSender({ EMAIL_DRIVER: 'none' } as Env)).toBeInstanceOf(NoSender);
    const off = new ChosenSms(settings({ SMS_DRIVER: 'none' }, 'none'), new LogSender());
    await expect(off.send(text)).rejects.toMatchObject({ reason: 'not set up', retriable: false });
    expect(off.provider).toBe('none');
  });
});
// rawasi:end accounts
