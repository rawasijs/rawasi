import { postJson, type ProviderHttpOptions } from './http';
import type { AiMessage, AiModel, ContentBlock, ModelRequest, ModelResponse } from './types';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

interface ChatResponse {
  choices: { message: ChatMessage; finish_reason: string }[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    /** What the provider read from its own cache (OpenAI caches long prompts by itself). */
    prompt_tokens_details?: { cached_tokens?: number | null } | null;
  };
}

/**
 * The OpenAI chat-completions format, which OpenAI, Gemini, DeepSeek, Mistral, OpenRouter and a
 * local Ollama all speak. `baseUrl` includes the version, e.g. `https://api.openai.com/v1`.
 */
export class OpenAiCompatibleModel implements AiModel {
  constructor(private readonly options: ProviderHttpOptions) {}

  async complete(request: ModelRequest): Promise<ModelResponse> {
    const messages: ChatMessage[] = [
      ...(request.system ? [{ role: 'system' as const, content: request.system }] : []),
      ...request.messages.flatMap(toChat),
    ];
    const res = (await postJson(
      this.options,
      '/chat/completions',
      { authorization: `Bearer ${this.options.apiKey}` },
      {
        model: this.options.model,
        [limitName(this.options.baseUrl)]: request.maxTokens ?? 4096,
        messages,
        ...(request.tools?.length
          ? {
              tools: request.tools.map((t) => ({
                type: 'function',
                function: { name: t.name, description: t.description, parameters: t.inputSchema },
              })),
            }
          : {}),
      },
    )) as ChatResponse;
    const choice = res.choices[0];
    const msg = choice?.message;
    const content: ContentBlock[] = [];
    if (msg?.content) content.push({ type: 'text', text: msg.content });
    for (const call of msg?.tool_calls ?? []) {
      let input: Record<string, unknown>;
      try {
        input = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        input = {};
      }
      content.push({ type: 'tool_use', id: call.id, name: call.function.name, input });
    }
    return {
      content,
      stopReason:
        choice?.finish_reason === 'tool_calls'
          ? 'tool_use'
          : choice?.finish_reason === 'length'
            ? 'max_tokens'
            : choice?.finish_reason === 'stop'
              ? 'end'
              : choice?.finish_reason === 'content_filter'
                ? 'refusal'
                : 'other',
      usage: {
        inputTokens: res.usage?.prompt_tokens ?? 0,
        outputTokens: res.usage?.completion_tokens ?? 0,
        ...(res.usage?.prompt_tokens_details?.cached_tokens
          ? { cachedInputTokens: res.usage.prompt_tokens_details.cached_tokens }
          : {}),
      },
    };
  }
}

/** OpenAI's own models take the limit under a newer name than what speaks their format. */
const limitName = (baseUrl: string) =>
  /^https:\/\/api\.openai\.com(\/|$)/.test(baseUrl) ? 'max_completion_tokens' : 'max_tokens';

function toChat(m: AiMessage): ChatMessage[] {
  const results = m.content.filter((b) => b.type === 'tool_result');
  if (results.length > 0) {
    return results.map((r) => ({
      role: 'tool' as const,
      tool_call_id: r.toolUseId,
      content: r.content,
    }));
  }
  const text = m.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
  const calls = m.content.filter((b) => b.type === 'tool_use');
  return [
    {
      role: m.role,
      content: text || null,
      ...(calls.length
        ? {
            tool_calls: calls.map((c) => ({
              id: c.id,
              type: 'function' as const,
              function: { name: c.name, arguments: JSON.stringify(c.input) },
            })),
          }
        : {}),
    },
  ];
}
