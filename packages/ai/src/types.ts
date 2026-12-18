export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; toolUseId: string; content: string; isError?: boolean }
  /**
   * A block only its provider reads (Claude's thinking, with its signature): kept as it came and
   * sent back unchanged to that provider on the next request; other providers never see it.
   * Store it with the conversation like any other block.
   */
  | { type: 'provider'; provider: string; data: Record<string, unknown> };

export interface AiMessage {
  role: 'user' | 'assistant';
  content: ContentBlock[];
}

export interface AiTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ModelRequest {
  system?: string;
  messages: AiMessage[];
  tools?: AiTool[];
  maxTokens?: number;
}

export interface Usage {
  /** Every input token the request was billed for: read fresh, written to the cache, or read from it. */
  inputTokens: number;
  outputTokens: number;
  /** Of `inputTokens`, read from the provider's cache (cheaper: a tenth on Claude). */
  cachedInputTokens?: number;
  /** Of `inputTokens`, written to the provider's cache for the next requests. */
  cacheWriteTokens?: number;
}

export interface ModelResponse {
  content: ContentBlock[];
  /** `refusal`: the provider declined to answer (its safety classifiers). */
  stopReason: 'end' | 'tool_use' | 'max_tokens' | 'refusal' | 'other';
  usage: Usage;
}

/** Any model behind one port; the provider, address, model and key are settings, not code. */
export interface AiModel {
  complete(request: ModelRequest): Promise<ModelResponse>;
}

/** The provider refused or failed the call. Map to `AI_PROVIDER_ERROR`; never show `detail` verbatim to end users. */
export class AiProviderError extends Error {
  constructor(
    readonly status: number | null,
    readonly detail: string,
  ) {
    super(`AI provider error${status ? ` (${status})` : ''}`);
    this.name = 'AiProviderError';
  }
}

export const textOf = (blocks: readonly ContentBlock[]): string =>
  blocks
    .filter((b): b is Extract<ContentBlock, { type: 'text' }> => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
