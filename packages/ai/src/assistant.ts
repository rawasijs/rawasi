import {
  textOf,
  type AiMessage,
  type AiModel,
  type AiTool,
  type ContentBlock,
  type Usage,
} from './types';

export const DEFAULT_MAX_TURNS = 8;
export const DEFAULT_MAX_TOOL_RESULT_CHARS = 20_000;
export const DEFAULT_HISTORY_TURNS = 20;

/** A change the assistant wants to make. It runs only when the person presses Yes. */
export interface ProposedAction {
  toolUseId: string;
  name: string;
  input: Record<string, unknown>;
}

export interface RunAssistantInput {
  model: AiModel;
  system: string;
  /** The conversation so far, ending with the person's new message. */
  messages: AiMessage[];
  tools: AiTool[];
  /** Reads run at once; anything else becomes a proposal. */
  isReadOnly: (toolName: string) => boolean;
  /** Runs a read as the person (usually an MCP tool call over HTTP with their session). */
  execute: (
    toolName: string,
    input: Record<string, unknown>,
  ) => Promise<{ text: string; isError: boolean }>;
  maxTurns?: number;
  maxToolResultChars?: number;
  maxTokens?: number;
  /** Called after every model call: count tokens per tenant, enforce a monthly budget. */
  onUsage?: (usage: Usage) => void | Promise<void>;
}

export interface RunAssistantResult {
  /** The assistant's answer to show. */
  text: string;
  /** At most one proposed change per answer. */
  proposal: ProposedAction | null;
  /** The new messages to append to the conversation (assistant turns and tool results). */
  newMessages: AiMessage[];
  usage: Usage;
  turns: number;
  /** `refused`: the model declined (its safety classifiers); `text` may be empty. */
  stopped: 'answered' | 'max_turns' | 'max_tokens' | 'refused';
}

const PROPOSED_NOTE =
  'Not run yet. It is shown to the person with its exact inputs and runs only if they confirm. Tell them what it will do.';
const ONE_PROPOSAL_NOTE =
  'Refused: only one change can be proposed per answer. Ask the person first.';

/**
 * The assistant's loop: the model may call tools; reads run immediately as the person, and a
 * change is never run by the model, only stored as a proposal for the person to confirm. Stops
 * after `maxTurns` model calls.
 */
export async function runAssistant(input: RunAssistantInput): Promise<RunAssistantResult> {
  const maxTurns = input.maxTurns ?? DEFAULT_MAX_TURNS;
  const maxChars = input.maxToolResultChars ?? DEFAULT_MAX_TOOL_RESULT_CHARS;
  const known = new Set(input.tools.map((t) => t.name));
  const conversation = [...input.messages];
  const newMessages: AiMessage[] = [];
  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let proposal: ProposedAction | null = null;

  for (let turn = 1; turn <= maxTurns; turn++) {
    const res = await input.model.complete({
      system: input.system,
      messages: conversation,
      tools: input.tools,
      maxTokens: input.maxTokens,
    });
    usage.inputTokens += res.usage.inputTokens;
    usage.outputTokens += res.usage.outputTokens;
    if (res.usage.cachedInputTokens)
      usage.cachedInputTokens = (usage.cachedInputTokens ?? 0) + res.usage.cachedInputTokens;
    if (res.usage.cacheWriteTokens)
      usage.cacheWriteTokens = (usage.cacheWriteTokens ?? 0) + res.usage.cacheWriteTokens;
    await input.onUsage?.(res.usage);

    const assistant: AiMessage = { role: 'assistant', content: res.content };
    conversation.push(assistant);
    newMessages.push(assistant);

    const calls = res.content.filter(
      (b): b is Extract<ContentBlock, { type: 'tool_use' }> => b.type === 'tool_use',
    );
    if (res.stopReason !== 'tool_use' || calls.length === 0) {
      return {
        text: textOf(res.content),
        proposal,
        newMessages,
        usage,
        turns: turn,
        stopped:
          res.stopReason === 'max_tokens'
            ? 'max_tokens'
            : res.stopReason === 'refusal'
              ? 'refused'
              : 'answered',
      };
    }

    const results: ContentBlock[] = [];
    for (const call of calls) {
      if (!known.has(call.name)) {
        results.push({
          type: 'tool_result',
          toolUseId: call.id,
          content: `Unknown tool: ${call.name}`,
          isError: true,
        });
      } else if (input.isReadOnly(call.name)) {
        const out = await input
          .execute(call.name, call.input)
          .catch(() => ({ text: 'The tool call failed', isError: true }));
        const text =
          out.text.length > maxChars ? `${out.text.slice(0, maxChars)}\n… (cut)` : out.text;
        results.push({
          type: 'tool_result',
          toolUseId: call.id,
          content: text,
          isError: out.isError,
        });
      } else if (proposal) {
        results.push({
          type: 'tool_result',
          toolUseId: call.id,
          content: ONE_PROPOSAL_NOTE,
          isError: true,
        });
      } else {
        proposal = { toolUseId: call.id, name: call.name, input: call.input };
        results.push({ type: 'tool_result', toolUseId: call.id, content: PROPOSED_NOTE });
      }
    }
    const toolTurn: AiMessage = { role: 'user', content: results };
    conversation.push(toolTurn);
    newMessages.push(toolTurn);
  }
  return { text: '', proposal, newMessages, usage, turns: maxTurns, stopped: 'max_turns' };
}

/**
 * Keeps the last `turns` exchanges, never cutting between a tool call and its result (a
 * history that starts with a tool result is refused by providers).
 */
export function trimHistory(
  messages: readonly AiMessage[],
  turns = DEFAULT_HISTORY_TURNS,
): AiMessage[] {
  const max = turns * 2;
  let start = Math.max(0, messages.length - max);
  const isPersonTurn = (m: AiMessage) =>
    m.role === 'user' && !m.content.some((b) => b.type === 'tool_result');
  while (start < messages.length && !isPersonTurn(messages[start]!)) start++;
  return messages.slice(start);
}
