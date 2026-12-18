import { postJson, type ProviderHttpOptions } from './http';
import type { AiModel, ContentBlock, ModelRequest, ModelResponse } from './types';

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
  usage: { input_tokens: number; output_tokens: number };
}

/** Claude through the Messages API, with no SDK. */
export class AnthropicModel implements AiModel {
  constructor(
    private readonly options: Omit<ProviderHttpOptions, 'baseUrl'> & {
      baseUrl?: string;
      version?: string;
    },
  ) {}

  async complete(request: ModelRequest): Promise<ModelResponse> {
    const body = {
      model: this.options.model,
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
      usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
    };
  }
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
