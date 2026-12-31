import { describe, expect, it, vi } from 'vitest';
import { AiProviderError, type AiModel } from '@rawasi/ai';
import type { ApiTool } from '@rawasi/mcp';
import type { Principal } from '@rawasi/nest-auth';
import type { Env } from '../../../config/env';
import { callsOver } from '../../ai/tests/fixtures';
import { AssistantService, billedInput, systemPrompt } from '../assistant.service';
import type { AssistantTools } from '../assistant-tools';
import type { IAssistantRepository } from '../interfaces/assistant.repository.interface';
import type { AssistantCaller } from '../interfaces/assistant.service.interface';
import { accessOf } from '../../../common/access';

const NOW = new Date('2027-01-31T22:00:00Z'); // 1 February in Riyadh
const env = { APP_NAME: 'App', AI_MODEL: 'claude-opus-5-5', AI_MONTHLY_TOKENS: 1_000 } as Env;
const caller: AssistantCaller = {
  principal: { type: 'user', id: 'u1', userId: 'u1' },
  scopeId: 's1',
  can: () => true,
  headers: {},
  locale: 'ar',
};
const conversation = { id: 'c1', title: 't', proposal: null, updatedAt: NOW };
const tool = {
  name: 'Things_create',
  title: 'Create a thing',
  method: 'POST',
  path: '/api/v1/things',
  description: 'd',
  inputSchema: { type: 'object', properties: {}, required: [] },
  annotations: { readOnlyHint: false },
} as unknown as ApiTool;

function serviceWith(model: AiModel | null, repo: Partial<IAssistantRepository> = {}) {
  const store: IAssistantRepository = {
    list: vi.fn(),
    find: vi.fn().mockResolvedValue(conversation),
    create: vi.fn().mockResolvedValue(conversation),
    messages: vi.fn().mockResolvedValue([]),
    append: vi.fn(),
    takeProposal: vi.fn().mockResolvedValue(true),
    delete: vi.fn(),
    used: vi.fn().mockResolvedValue(0),
    spend: vi.fn(),
    ...repo,
  };
  const tools = {
    visible: () => [tool],
    call: vi.fn().mockResolvedValue({ text: '{"id":"t1"}', isError: false, status: 201 }),
  } as unknown as AssistantTools;
  return {
    service: new AssistantService(store, callsOver(model).calls, tools, env, () => NOW),
    store,
    tools,
  };
}

describe('AssistantService', () => {
  it('is off without a model', async () => {
    await expect(serviceWith(null).service.send(caller, null, 'hi')).rejects.toMatchObject({
      status: 503,
      response: { errors: [{ code: 'ASSISTANT_DISABLED' }] },
    });
  });

  it('counts the month in Riyadh against the limit', async () => {
    const used = vi.fn().mockResolvedValue(1_000);
    const model = { complete: vi.fn() };
    await expect(
      serviceWith(model, { used }).service.send(caller, null, 'hi'),
    ).rejects.toMatchObject({ status: 429 });
    expect(used).toHaveBeenCalledWith('s1', '2027-02');
    expect(model.complete).not.toHaveBeenCalled();
  });

  it('turns a provider’s failure into AI_PROVIDER_ERROR', async () => {
    const model = { complete: vi.fn().mockRejectedValue(new AiProviderError(529, 'overloaded')) };
    await expect(serviceWith(model).service.send(caller, null, 'hi')).rejects.toMatchObject({
      status: 502,
      response: { errors: [{ code: 'AI_PROVIDER_ERROR', meta: { status: 529 } }] },
    });
  });

  it('keeps a proposed change for the Yes, spends the tokens, and says when the model declined', async () => {
    const model = {
      complete: vi
        .fn()
        .mockResolvedValueOnce({
          content: [{ type: 'tool_use', id: 'p1', name: 'Things_create', input: { body: {} } }],
          stopReason: 'tool_use',
          usage: { inputTokens: 10, outputTokens: 5 },
        })
        .mockResolvedValueOnce({
          content: [],
          stopReason: 'refusal',
          usage: { inputTokens: 1, outputTokens: 0 },
        }),
    };
    const { service, store } = serviceWith(model);
    const reply = await service.send(caller, null, 'أضف شيئًا');
    expect(reply).toMatchObject({
      conversationId: 'c1',
      refused: true,
      proposal: { id: 'p1', tool: 'Things_create', method: 'POST', path: '/api/v1/things' },
    });
    expect(store.spend).toHaveBeenCalledWith('s1', '2027-02', 10, 5);
    expect(store.append).toHaveBeenCalledWith(
      'c1',
      expect.arrayContaining([{ role: 'user', content: [{ type: 'text', text: 'أضف شيئًا' }] }]),
      expect.objectContaining({ id: 'p1' }),
      NOW,
    );
  });

  it('runs the proposal as the person on Yes, and notes a No', async () => {
    const proposal = { id: 'p1', tool: 'Things_create', title: 'Create', input: { body: {} } };
    const { service, store, tools } = serviceWith(null, {
      find: vi.fn().mockResolvedValue({ ...conversation, proposal }),
    });
    expect(await service.confirm(caller, 'c1', 'p1')).toEqual({
      ok: true,
      status: 201,
      text: '{"id":"t1"}',
    });
    expect(tools.call).toHaveBeenCalledWith(tool, { body: {} }, {});
    expect(store.append).toHaveBeenLastCalledWith(
      'c1',
      [expect.objectContaining({ role: 'note' })],
      null,
      NOW,
    );
    await service.dismiss(caller, 'c1');
    expect(store.append).toHaveBeenCalledTimes(2);

    // Pressed twice: the second finds it taken, and nothing runs again.
    vi.mocked(store.takeProposal).mockResolvedValue(false);
    await expect(service.confirm(caller, 'c1', 'p1')).rejects.toMatchObject({
      response: { errors: [{ code: 'ASSISTANT_NO_PROPOSAL', meta: { pending: null } }] },
    });
    expect(tools.call).toHaveBeenCalledTimes(1);
  });

  it('cuts a long title or result without leaving half an emoji, which no database keeps', async () => {
    const words = `${'x'.repeat(79)}😀 and more`;
    const { service, store } = serviceWith({
      complete: vi.fn().mockResolvedValue({
        content: [{ type: 'text', text: 'ok' }],
        stopReason: 'end_turn',
        usage: { inputTokens: 1, outputTokens: 1 },
      }),
    });
    await service.send(caller, null, words);
    expect(store.create).toHaveBeenCalledWith('u1', 's1', 'x'.repeat(79));

    const proposal = { id: 'p1', tool: 'Things_create', title: 'Create', input: {} };
    const confirmed = serviceWith(null, {
      find: vi.fn().mockResolvedValue({ ...conversation, proposal }),
    });
    const text = `${'x'.repeat(1_999)}😀`;
    vi.mocked(confirmed.tools.call).mockResolvedValue({ text, isError: false, status: 200 });
    expect((await confirmed.service.confirm(caller, 'c1', 'p1')).text).toBe('x'.repeat(1_999));
    expect(JSON.stringify(vi.mocked(confirmed.store.append).mock.calls)).not.toMatch(/\\ud83d/);
  });

  it('shows the words of a conversation, never its tool calls or notes', async () => {
    const at = NOW;
    const { service } = serviceWith(null, {
      messages: vi.fn().mockResolvedValue([
        { id: 'm1', role: 'user', content: [{ type: 'text', text: 'سؤال' }], createdAt: at },
        {
          id: 'm2',
          role: 'assistant',
          content: [{ type: 'tool_use', id: 't', name: 'x', input: {} }],
          createdAt: at,
        },
        { id: 'm3', role: 'note', content: [{ type: 'text', text: 'Confirmed' }], createdAt: at },
      ]),
    });
    const shown = await service.conversation(caller, 'c1');
    expect(shown.messages.map((m) => m.text)).toEqual(['سؤال']);
  });
});

describe('systemPrompt and accessOf', () => {
  it('tells the model the day, the language and that changes wait for a Yes', () => {
    const prompt = systemPrompt({ app: 'App', today: '2027-02-01', locale: 'en' });
    expect(prompt).toContain('2027-02-01');
    expect(prompt).toContain('English');
    expect(prompt).toMatch(/confirms it/);
  });

  it('lets an admin call anything, and a person what their keys open', () => {
    const person = { type: 'user', id: 'u', userId: 'u', permissions: ['users:view'] } as Principal;
    const request = {
      // rawasi:feature organizations
      organization: { id: 'o1', roleId: 'r', isOwner: false, permissions: ['teams:view'] },
      // rawasi:end organizations
    };
    const { can } = accessOf(person, request);
    expect(can('users:view')).toBe(true);
    expect(can('users:delete')).toBe(false);
    expect(accessOf({ ...person, isAdmin: true }, request).can('users:delete')).toBe(true);
  });
});

describe('billedInput', () => {
  it('counts what was read from the cache at a tenth', () => {
    expect(billedInput({ inputTokens: 1_000, outputTokens: 0 })).toBe(1_000);
    expect(billedInput({ inputTokens: 1_000, outputTokens: 0, cachedInputTokens: 900 })).toBe(190);
  });
});
