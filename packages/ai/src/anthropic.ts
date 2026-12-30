import { postJson, type ProviderHttpOptions } from './http';
import {
  AiProviderError,
  type AiMessage,
  type AiModel,
  type ContentBlock,
  type ModelRequest,
  type ModelResponse,
} from './types';

type AnthropicBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean }
  /** Thinking and anything else Claude sends: passed back exactly as it came. */
  | ({ type: string } & Record<string, unknown>);

const PROVIDER = 'anthropic';

interface AnthropicResponse {
  content: AnthropicBlock[];
  stop_reason: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens?: number | null;
    cache_read_input_tokens?: number | null;
  };
}

/** Claude through the Messages API, with no SDK. */
export class AnthropicModel implements AiModel {
  constructor(
    private readonly options: Omit<ProviderHttpOptions, 'baseUrl'> & {
      baseUrl?: string;
      version?: string;
      /**
       * Prompt caching (default on): the request's stable start (tools, system, the conversation
       * so far) is cached, so the next turn of a tool loop or a conversation reads it at a tenth
       * of the price. `false` turns it off.
       */
      cache?: boolean;
    },
  ) {}

  /**
   * Claude reads its own thinking back only in the conversation that made it: a history cut short,
   * another day in `system` or another tool, and newer models refuse it. It is asked again then
   * without that thinking, which only it reads.
   */
  async complete(request: ModelRequest): Promise<ModelResponse> {
    try {
      return await this.ask(request);
    } catch (e) {
      if (!isForeignThinking(e)) throw e;
      return this.ask({ ...request, messages: request.messages.flatMap(withoutThinking) });
    }
  }

  private async ask(request: ModelRequest): Promise<ModelResponse> {
    const body = {
      model: this.options.model,
      // Automatic caching: the breakpoint moves to the last cacheable block of every request.
      ...(this.options.cache === false ? {} : { cache_control: { type: 'ephemeral' } }),
      max_tokens: request.maxTokens ?? 4096,
      ...(request.system ? { system: request.system } : {}),
      messages: request.messages.map((m) => ({
        role: m.role,
        content: m.content.flatMap(toAnthropic),
      })),
      ...(request.tools?.length
        ? {
            tools: request.tools.map((t) => ({
              name: t.name,
              description: t.description,
              input_schema: t.inputSchema,
            })),
          }
        : {}),
    };
    const res = (await postJson(
      { ...this.options, baseUrl: this.options.baseUrl ?? 'https://api.anthropic.com' },
      '/v1/messages',
      {
        'x-api-key': this.options.apiKey,
        'anthropic-version': this.options.version ?? '2023-06-01',
      },
      body,
    )) as AnthropicResponse;
    return {
      content: res.content.map(fromAnthropic),
      stopReason:
        res.stop_reason === 'tool_use'
          ? 'tool_use'
          : res.stop_reason === 'max_tokens'
            ? 'max_tokens'
            : res.stop_reason === 'end_turn'
              ? 'end'
              : res.stop_reason === 'refusal'
                ? 'refusal'
                : 'other',
      usage: usageOf(res.usage),
    };
  }
}

const isForeignThinking = (e: unknown) =>
  e instanceof AiProviderError &&
  e.status === 400 &&
  /invalid `signature` in `(redacted_)?thinking` block/i.test(e.detail);

const isThinking = (b: ContentBlock) =>
  b.type === 'provider' &&
  b.provider === PROVIDER &&
  (b.data.type === 'thinking' || b.data.type === 'redacted_thinking');

/** A turn without Claude's thinking; one that was nothing else is left out. */
function withoutThinking(m: AiMessage): AiMessage[] {
  const content = m.content.filter((b) => !isThinking(b));
  return content.length > 0 ? [{ ...m, content }] : [];
}

/** Claude's usage: `input_tokens` leaves out what was cached, so the total adds them back. */
function usageOf(u: AnthropicResponse['usage']): ModelResponse['usage'] {
  const written = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  return {
    inputTokens: u.input_tokens + written + read,
    outputTokens: u.output_tokens,
    ...(written ? { cacheWriteTokens: written } : {}),
    ...(read ? { cachedInputTokens: read } : {}),
  };
}

/** A block as Claude reads it; another provider's own blocks are left out. */
function toAnthropic(b: ContentBlock): AnthropicBlock[] {
  if (b.type === 'provider') return b.provider === PROVIDER ? [b.data as AnthropicBlock] : [];
  if (b.type === 'tool_result') {
    return [
      {
        type: 'tool_result',
        tool_use_id: b.toolUseId,
        content: b.content,
        ...(b.isError ? { is_error: true } : {}),
      },
    ];
  }
  return [b];
}

/**
 * Text and tool calls as they are; every other block (thinking, with its signature) kept whole,
 * to go back unchanged on the next request of the conversation.
 */
function fromAnthropic(b: AnthropicBlock): ContentBlock {
  if (b.type === 'text' && typeof b.text === 'string') return { type: 'text', text: b.text };
  if (b.type === 'tool_use' && typeof b.id === 'string' && typeof b.name === 'string')
    return {
      type: 'tool_use',
      id: b.id,
      name: b.name,
      input: (b.input ?? {}) as Record<string, unknown>,
    };
  return { type: 'provider', provider: PROVIDER, data: { ...b } };
}
