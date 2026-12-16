import type { OtpChallenges } from '@rawasi/nest-auth';
import type { Notifier } from '@rawasi/notify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IAuthRepository } from '../interfaces/auth.repository.interface';
import { RESET_PURPOSE, SendResetCodeHandler } from '../jobs/send-reset-code.handler';
import { SEND_RESET_CODE } from '../jobs/send-reset-code.job';

const NOW = new Date('2026-12-14T09:00:00Z');
const ctx = { id: '1', name: 'send-reset-code', attempt: 1, requestId: 'r' };
const person = { id: 'u1', email: 'sara@example.com', mobile: '+966551234567', locale: 'en' };

describe('SendResetCodeHandler', () => {
  let repo: { findContact: ReturnType<typeof vi.fn> };
  let otp: { issue: ReturnType<typeof vi.fn> };
  let notifier: { notify: ReturnType<typeof vi.fn> };
  let handler: SendResetCodeHandler;

  beforeEach(() => {
    repo = { findContact: vi.fn().mockResolvedValue(person) };
    otp = { issue: vi.fn().mockResolvedValue({ ok: true, code: '482913', expiresAt: NOW }) };
    notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
    handler = new SendResetCodeHandler(
      repo as unknown as IAuthRepository,
      otp as unknown as OtpChallenges,
      notifier as unknown as Notifier,
      () => NOW,
    );
  });

  it('is the send-reset-code job, tried once', () => {
    expect(SEND_RESET_CODE).toMatchObject({ name: 'send-reset-code', attempts: 1 });
  });

  it('makes a code for the email and sends it there, in the person’s language', async () => {
    await handler.handle({ userId: 'u1', via: 'email' }, ctx);
    expect(otp.issue).toHaveBeenCalledWith('sara@example.com', RESET_PURPOSE, NOW);
    expect(notifier.notify).toHaveBeenCalledWith({
      templateKey: 'auth.reset-code',
      recipient: { userId: 'u1', locale: 'en', email: 'sara@example.com' },
      vars: { code: '482913' },
      channels: ['email'],
    });
  });

  it('sends by SMS to the mobile', async () => {
    await handler.handle({ userId: 'u1', via: 'sms' }, ctx);
    expect(otp.issue).toHaveBeenCalledWith('+966551234567', RESET_PURPOSE, NOW);
    expect(notifier.notify.mock.calls[0]![0]).toMatchObject({
      recipient: { phone: '+966551234567' },
      channels: ['sms'],
    });
  });

  it('sends nothing when the person is gone, has no mobile, or asked too soon', async () => {
    repo.findContact.mockResolvedValueOnce(null);
    await handler.handle({ userId: 'u1', via: 'email' }, ctx);
    repo.findContact.mockResolvedValueOnce({ ...person, mobile: null });
    await handler.handle({ userId: 'u1', via: 'sms' }, ctx);
    otp.issue.mockResolvedValueOnce({ ok: false, reason: 'too_soon', retryAfterSeconds: 30 });
    await handler.handle({ userId: 'u1', via: 'email' }, ctx);
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('logs a send that failed, without throwing (another code can be asked for)', async () => {
    notifier.notify.mockResolvedValue([{ status: 'failed', reason: 'refused' }]);
    await expect(handler.handle({ userId: 'u1', via: 'email' }, ctx)).resolves.toBeUndefined();
  });
});
