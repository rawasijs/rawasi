import { describe, expect, it, vi } from 'vitest';
import { AnthropicModel } from '../anthropic';
import { OpenAiCompatibleModel } from '../openai';
import { runAssistant, trimHistory } from '../assistant';
import { AiProviderError, type AiMessage, type AiModel, type ModelResponse } from '../types';

const user = (text: string): AiMessage => ({ role: 'user', content: [{ type: 'text', text }] });
const tools = [
  { name: 'Orders_list', description: 'List orders', inputSchema: { type: 'object' } },
  { name: 'Orders_cancel', description: 'Cancel an order', inputSchema: { type: 'object' } },
];
const usage = { inputTokens: 10, outputTokens: 5 };

function scripted(...responses: ModelResponse[]): AiModel & { complete: ReturnType<typeof vi.fn> } {
  const complete = vi.fn();
  for (const r of responses) complete.mockResolvedValueOnce(r);
  return { complete };
}

describe('runAssistant', () => {
  it('runs reads at once and answers', async () => {
    const model = scripted(
      {
        content: [{ type: 'tool_use', id: 't1', name: 'Orders_list', input: { status: 'late' } }],
        stopReason: 'tool_use',
        usage,
      },
      { content: [{ type: 'text', text: 'You have 3 late orders.' }], stopReason: 'end', usage },
    );
    const execute = vi.fn().mockResolvedValue({ text: '{"total":3}', isError: false });
    const onUsage = vi.fn();
    const r = await runAssistant({
      model,
      system: 's',
      messages: [user('late?')],
      tools,
      isReadOnly: (n) => n.endsWith('_list'),
      execute,
      onUsage,
    });
    expect(execute).toHaveBeenCalledWith('Orders_list', { status: 'late' });
    expect(r).toMatchObject({
      text: 'You have 3 late orders.',
      proposal: null,
      turns: 2,
      stopped: 'answered',
      usage: { inputTokens: 20, outputTokens: 10 },
    });
    expect(onUsage).toHaveBeenCalledTimes(2);
    expect(r.newMessages[1]?.content[0]).toMatchObject({
      type: 'tool_result',
      toolUseId: 't1',
      content: '{"total":3}',
    });
  });

  it('never runs a change: it becomes the one proposal', async () => {
    const model = scripted(
      {
        content: [
          { type: 'tool_use', id: 'a', name: 'Orders_cancel', input: { id: 'o1' } },
          { type: 'tool_use', id: 'b', name: 'Orders_cancel', input: { id: 'o2' } },
        ],
        stopReason: 'tool_use',
        usage,
      },
      { content: [{ type: 'text', text: 'Confirm to cancel o1.' }], stopReason: 'end', usage },
    );
    const execute = vi.fn();
    const r = await runAssistant({
      model,
      system: 's',
      messages: [user('cancel')],
      tools,
      isReadOnly: () => false,
      execute,
    });
    expect(execute).not.toHaveBeenCalled();
    expect(r.proposal).toEqual({ toolUseId: 'a', name: 'Orders_cancel', input: { id: 'o1' } });
    const results = r.newMessages[1]?.content ?? [];
    expect(results[1]).toMatchObject({ toolUseId: 'b', isError: true });
  });

  it('refuses unknown tools, cuts long results and survives a failing read', async () => {
    const model = scripted(
      {
        content: [
          { type: 'tool_use', id: 'u', name: 'Hack_all', input: {} },
          { type: 'tool_use', id: 'r', name: 'Orders_list', input: {} },
        ],
        stopReason: 'tool_use',
        usage,
      },
      {
        content: [{ type: 'tool_use', id: 'f', name: 'Orders_list', input: {} }],
        stopReason: 'tool_use',
        usage,
      },
      { content: [{ type: 'text', text: 'done' }], stopReason: 'end', usage },
    );
    const execute = vi
      .fn()
      .mockResolvedValueOnce({ text: 'x'.repeat(30), isError: false })
      .mockRejectedValueOnce(new Error('boom'));
    const r = await runAssistant({
      model,
      system: 's',
      messages: [user('q')],
      tools,
      isReadOnly: () => true,
      execute,
      maxToolResultChars: 10,
    });
    expect(r.newMessages[1]?.content).toEqual([
      { type: 'tool_result', toolUseId: 'u', content: 'Unknown tool: Hack_all', isError: true },
      { type: 'tool_result', toolUseId: 'r', content: 'xxxxxxxxxx\n… (cut)', isError: false },
    ]);
    expect(r.newMessages[3]?.content[0]).toMatchObject({
      isError: true,
      content: expect.stringContaining('The tool') as unknown,
    });
  });

  it('stops after the turn limit', async () => {
    const loop: ModelResponse = {
      content: [{ type: 'tool_use', id: 'x', name: 'Orders_list', input: {} }],
      stopReason: 'tool_use',
      usage,
    };
    const model = scripted(loop, loop, loop);
    const r = await runAssistant({
      model,
      system: 's',
      messages: [user('q')],
      tools,
      isReadOnly: () => true,
      execute: () => Promise.resolve({ text: '[]', isError: false }),
      maxTurns: 3,
    });
    expect(r).toMatchObject({ stopped: 'max_turns', turns: 3 });
  });
});

describe('trimHistory', () => {
  it('keeps the last turns and never starts on a tool result', () => {
    const msgs: AiMessage[] = [
      user('1'),
      { role: 'assistant', content: [{ type: 'tool_use', id: 't', name: 'x', input: {} }] },
      { role: 'user', content: [{ type: 'tool_result', toolUseId: 't', content: 'r' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'a' }] },
      user('2'),
      { role: 'assistant', content: [{ type: 'text', text: 'b' }] },
    ];
    expect(trimHistory(msgs, 2)).toEqual(msgs.slice(4));
    expect(trimHistory(msgs, 10)).toEqual(msgs);
  });
});

const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const publicDns = { allowPrivateBaseUrl: false };

describe('AnthropicModel', () => {
  it('maps the request and the answer', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonRes({
        content: [
          { type: 'text', text: 'Checking.' },
          { type: 'tool_use', id: 'tu1', name: 'Orders_list', input: { page: 1 } },
        ],
        stop_reason: 'tool_use',
        usage: { input_tokens: 12, output_tokens: 7 },
      }),
    );
    const model = new AnthropicModel({
      apiKey: 'sk-test',
      model: 'claude-test',
      fetch: fetchMock,
      baseUrl: 'https://8.8.8.8',
      ...publicDns,
    });
    const res = await model.complete({
      system: 'sys',
      messages: [
        user('hi'),
        {
          role: 'user',
          content: [{ type: 'tool_result', toolUseId: 'x', content: 'r', isError: true }],
        },
      ],
      tools: [tools[0]!],
    });
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit & { headers: Record<string, string> },
    ];
    expect(url).toBe('https://8.8.8.8/v1/messages');
    expect(init.headers).toMatchObject({
      'x-api-key': 'sk-test',
      'anthropic-version': '2023-06-01',
    });
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: 'claude-test',
      system: 'sys',
      tools: [{ name: 'Orders_list', input_schema: { type: 'object' } }],
    });
    expect((body.messages as { content: unknown[] }[])[1]?.content[0]).toEqual({
      type: 'tool_result',
      tool_use_id: 'x',
      content: 'r',
      is_error: true,
    });
    expect(res).toEqual({
      content: [
        { type: 'text', text: 'Checking.' },
        { type: 'tool_use', id: 'tu1', name: 'Orders_list', input: { page: 1 } },
      ],
      stopReason: 'tool_use',
      usage: { inputTokens: 12, outputTokens: 7 },
    });
  });
  it('keeps the thinking blocks whole and sends them back unchanged; another provider never sees them', async () => {
    const thinking = { type: 'thinking', thinking: '', signature: 'sig-1' };
    const fetchMock = vi.fn().mockImplementation(() =>
      jsonRes({
        content: [
          thinking,
          { type: 'tool_use', id: 'tu1', name: 'Orders_list', input: { page: 1 } },
        ],
        stop_reason: 'tool_use',
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    ) as typeof fetch & ReturnType<typeof vi.fn>;
    const model = new AnthropicModel({
      apiKey: 'k',
      model: 'm',
      fetch: fetchMock,
      baseUrl: 'https://8.8.8.8',
      ...publicDns,
    });
    const first = await model.complete({ messages: [user('hi')] });
    expect(first.content[0]).toEqual({ type: 'provider', provider: 'anthropic', data: thinking });
    await model.complete({
      messages: [
        user('hi'),
        { role: 'assistant', content: first.content },
        {
          role: 'assistant',
          content: [{ type: 'provider', provider: 'openai', data: { x: 1 } }],
        },
      ],
    });
    const body = JSON.parse(
      (fetchMock.mock.calls[1] as [string, RequestInit])[1].body as string,
    ) as {
      messages: { content: unknown[] }[];
    };
    expect(body.messages[1]!.content[0]).toEqual(thinking);
    expect(body.messages[2]!.content).toEqual([]);
  });

  it('reads a refusal as such, and the loop stops there', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonRes({
        content: [],
        stop_reason: 'refusal',
        usage: { input_tokens: 1, output_tokens: 0 },
      }),
    );
    const model = new AnthropicModel({
      apiKey: 'k',
      model: 'm',
      fetch: fetchMock,
      baseUrl: 'https://8.8.8.8',
      ...publicDns,
    });
    const result = await runAssistant({
      model,
      system: 's',
      messages: [user('hi')],
      tools: [],
      isReadOnly: () => true,
      execute: () => Promise.resolve({ text: '', isError: false }),
    });
    expect(result).toMatchObject({ stopped: 'refused', text: '', proposal: null });
  });

  it('caches the request’s stable start by default, and counts what was cached', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      jsonRes({
        content: [{ type: 'text', text: 'ok' }],
        stop_reason: 'end_turn',
        usage: {
          input_tokens: 10,
          output_tokens: 5,
          cache_creation_input_tokens: 200,
          cache_read_input_tokens: 3000,
        },
      }),
    ) as typeof fetch & ReturnType<typeof vi.fn>;
    const make = (cache?: boolean) =>
      new AnthropicModel({
        apiKey: 'k',
        model: 'm',
        fetch: fetchMock,
        baseUrl: 'https://8.8.8.8',
        ...publicDns,
        ...(cache === undefined ? {} : { cache }),
      });
    const res = await make().complete({ messages: [user('hi')] });
    const body = (n: number) =>
      JSON.parse((fetchMock.mock.calls[n] as [string, RequestInit])[1].body as string) as Record<
        string,
        unknown
      >;
    expect(body(0).cache_control).toEqual({ type: 'ephemeral' });
    expect(res.usage).toEqual({
      inputTokens: 3210,
      outputTokens: 5,
      cacheWriteTokens: 200,
      cachedInputTokens: 3000,
    });
    await make(false).complete({ messages: [user('hi')] });
    expect(body(1)).not.toHaveProperty('cache_control');
  });

  it('raises AiProviderError on a refusal', async () => {
    const model = new AnthropicModel({
      apiKey: 'k',
      model: 'm',
      baseUrl: 'https://8.8.8.8',
      fetch: vi.fn().mockResolvedValue(jsonRes({ error: 'bad key' }, 401)),
    });
    await expect(model.complete({ messages: [user('x')] })).rejects.toMatchObject({ status: 401 });
  });
  it('asks again without the thinking Claude no longer reads', async () => {
    const detail =
      'messages.1.content.0: Invalid `signature` in `thinking` block. The block is bound to a different conversation.';
    const answers = [
      new Response(JSON.stringify({ error: { message: detail } }), { status: 400 }),
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: 'ok' }],
          stop_reason: 'end_turn',
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      ),
    ];
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(answers.shift()!),
    );
    const model = new AnthropicModel({
      apiKey: 'k',
      model: 'claude-opus-5-6',
      baseUrl: 'https://1.1.1.1',
      fetch: fetchMock as unknown as typeof fetch,
    });
    const thinking = {
      type: 'provider' as const,
      provider: 'anthropic',
      data: { type: 'thinking', thinking: '', signature: 's' },
    };
    const answer = await model.complete({
      messages: [
        user('hi'),
        { role: 'assistant', content: [thinking, { type: 'text', text: 'hello' }] },
        user('again'),
      ],
    });
    expect(answer.stopReason).toBe('end');
    const sent = (call: number) => fetchMock.mock.calls[call]![1].body as string;
    expect(sent(0)).toContain('"signature":"s"');
    expect(sent(1)).not.toContain('thinking');
    expect(sent(1)).toContain('hello');
  });

  it('refuses a private provider address unless allowed', async () => {
    const model = new AnthropicModel({
      apiKey: 'k',
      model: 'm',
      baseUrl: 'https://127.0.0.1',
      fetch: vi.fn(),
    });
    await expect(model.complete({ messages: [user('x')] })).rejects.toMatchObject({
      reason: 'private',
    });
  });
});

describe('OpenAiCompatibleModel', () => {
  it('maps messages, tool calls and results to the chat format', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonRes({
        choices: [
          {
            message: {
              role: 'assistant',
              content: null,
              tool_calls: [
                {
                  id: 'c1',
                  type: 'function',
                  function: { name: 'Orders_list', arguments: '{"page":2}' },
                },
              ],
            },
            finish_reason: 'tool_calls',
          },
        ],
        usage: {
          prompt_tokens: 9,
          completion_tokens: 3,
          prompt_tokens_details: { cached_tokens: 4 },
        },
      }),
    );
    const model = new OpenAiCompatibleModel({
      apiKey: 'k',
      model: 'gpt-test',
      baseUrl: 'http://localhost:11434/v1',
      allowPrivateBaseUrl: true,
      fetch: fetchMock,
    });
    const res = await model.complete({
      system: 'sys',
      messages: [
        user('hi'),
        {
          role: 'assistant',
          content: [{ type: 'tool_use', id: 'c0', name: 'Orders_list', input: { page: 1 } }],
        },
        { role: 'user', content: [{ type: 'tool_result', toolUseId: 'c0', content: '[]' }] },
      ],
      tools: [tools[0]!],
    });
    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string) as {
      messages: unknown[];
      tools: unknown[];
    };
    expect(body.messages).toEqual([
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'hi' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'c0',
            type: 'function',
            function: { name: 'Orders_list', arguments: '{"page":1}' },
          },
        ],
      },
      { role: 'tool', tool_call_id: 'c0', content: '[]' },
    ]);
    expect(body.tools[0]).toMatchObject({ type: 'function', function: { name: 'Orders_list' } });
    expect(res).toEqual({
      content: [{ type: 'tool_use', id: 'c1', name: 'Orders_list', input: { page: 2 } }],
      stopReason: 'tool_use',
      usage: { inputTokens: 9, outputTokens: 3, cachedInputTokens: 4 },
    });
  });
  it('names the limit as OpenAI’s own models take it, and as before elsewhere', async () => {
    const answer = {
      choices: [{ message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }],
    };
    for (const [baseUrl, name] of [
      ['https://api.openai.com/v1', 'max_completion_tokens'],
      ['https://1.1.1.1/v1', 'max_tokens'],
    ] as const) {
      const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
        Promise.resolve(new Response(JSON.stringify(answer))),
      );
      const model = new OpenAiCompatibleModel({
        apiKey: 'k',
        model: 'm',
        baseUrl,
        allowPrivateBaseUrl: true,
        fetch: fetchMock as unknown as typeof fetch,
      });
      await model.complete({ messages: [user('hi')], maxTokens: 9 });
      expect(JSON.parse(fetchMock.mock.calls[0]![1].body as string)).toMatchObject({ [name]: 9 });
    }
  });

  it('turns a network failure into AiProviderError', async () => {
    const model = new OpenAiCompatibleModel({
      apiKey: 'k',
      model: 'm',
      baseUrl: 'https://8.8.8.8/v1',
      fetch: vi.fn().mockRejectedValue(new Error('ECONNRESET')),
    });
    await expect(model.complete({ messages: [user('x')] })).rejects.toBeInstanceOf(AiProviderError);
  });
});
