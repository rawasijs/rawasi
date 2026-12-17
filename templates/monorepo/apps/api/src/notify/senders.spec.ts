import { Logger } from '@nestjs/common';
import { LogSender } from '@rawasi/notify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env';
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
