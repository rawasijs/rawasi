import { AiProviderError } from '@rawasi/ai';
import { UrlNotAllowedError } from '@rawasi/server';
import { describe, expect, it, vi } from 'vitest';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { callsOver } from './fixtures';

const question = { messages: [] };
const answer = {
  content: [{ type: 'text' as const, text: 'ok' }],
  stopReason: 'end' as const,
  usage: { inputTokens: 10, outputTokens: 5 },
};

describe('AiCalls', () => {
  it('is off without a model, and keeps nothing aside', async () => {
    const { calls, usage } = callsOver(null);
    expect(await calls.status('trial')).toEqual({ enabled: false, model: null, spent: false });
    await expect(calls.ask('trial', question)).rejects.toMatchObject({
      status: 503,
      response: { errors: [{ code: 'AI_DISABLED' }] },
    });
    expect(usage.hold).not.toHaveBeenCalled();
  });

  it('counts what each answer spent, then lets go of what it kept aside', async () => {
    const { calls, usage } = callsOver({ complete: vi.fn().mockResolvedValue(answer) });
    const release = vi.fn().mockResolvedValue(undefined);
    usage.hold.mockResolvedValue(release);
    expect(await calls.ask('trial', question)).toBe(answer);
    expect(usage.spend).toHaveBeenCalledWith('trial', answer.usage, expect.anything());
    expect(release).toHaveBeenCalledOnce();
  });

  it('never asks the model past a limit', async () => {
    const complete = vi.fn();
    const { calls, usage } = callsOver({ complete });
    usage.hold.mockRejectedValue(AppError.of(429, ERROR_CODES.AI_LIMIT_REACHED, 'spent'));
    await expect(calls.ask('trial', question)).rejects.toMatchObject({ status: 429 });
    expect(complete).not.toHaveBeenCalled();
    usage.against.mockResolvedValue({ used: 5, limit: 5 });
    expect((await calls.status('trial')).spent).toBe(true);
  });

  it('turns a provider’s failure into AI_PROVIDER_ERROR, and lets go too', async () => {
    for (const [failure, status] of [
      [new AiProviderError(529, 'overloaded'), 529],
      [new UrlNotAllowedError('https://10.0.0.1', 'private'), null],
    ] as const) {
      const { calls, usage } = callsOver({ complete: vi.fn().mockRejectedValue(failure) });
      const release = vi.fn().mockResolvedValue(undefined);
      usage.hold.mockResolvedValue(release);
      await expect(calls.ask('trial', question)).rejects.toMatchObject({
        status: 502,
        response: { errors: [{ code: 'AI_PROVIDER_ERROR', meta: { status } }] },
      });
      expect(release).toHaveBeenCalledOnce();
    }
  });
});
