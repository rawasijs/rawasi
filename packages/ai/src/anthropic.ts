import { postJson, type ProviderHttpOptions } from './http';
import type { AiModel, ContentBlock, ModelRequest, ModelResponse } from './types';

type AnthropicBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };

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
        content: m.content.map(toAnthropic),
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
      content: res.content.flatMap(fromAnthropic),
      stopReason:
        res.stop_reason === 'tool_use'
          ? 'tool_use'
          : res.stop_reason === 'max_tokens'
            ? 'max_tokens'
            : res.stop_reason === 'end_turn'
              ? 'end'
              : 'other',
      usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
    };
  }
}

function toAnthropic(b: ContentBlock): AnthropicBlock {
  if (b.type === 'tool_result') {
    return {
      type: 'tool_result',
      tool_use_id: b.toolUseId,
      content: b.content,
      ...(b.isError ? { is_error: true } : {}),
    };
  }
  return b;
}

function fromAnthropic(b: AnthropicBlock): ContentBlock[] {
  if (b.type === 'text') return [{ type: 'text', text: b.text }];
  if (b.type === 'tool_use') return [{ type: 'tool_use', id: b.id, name: b.name, input: b.input }];
  return [];
}
