import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  runAssistant,
  textOf,
  trimHistory,
  type AiMessage,
  type ContentBlock,
  type Usage,
} from '@rawasi/ai';
import { businessToday, cutText, paginated, type Paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import type { Prisma } from '../../generated/prisma';
import { AiCalls } from '../ai/ai-calls';
import { AssistantTools } from './assistant-tools';
import type {
  AssistantReplyDto,
  AssistantStatusDto,
  AssistantMessageDto,
  AssistantConversationDto,
  AssistantConversationSummaryDto,
  AssistantProposalDto,
  AssistantProposalResultDto,
} from './dto/assistant.dto';
import {
  ASSISTANT_REPOSITORY,
  type IAssistantRepository,
  type MessageRow,
} from './interfaces/assistant.repository.interface';
import type { AssistantCaller, IAssistantService } from './interfaces/assistant.service.interface';

const TITLE_LENGTH = 80;
/** A turn the model reads as the person's but the screen does not show: a Yes or a No, with its result. */
const NOTE = 'note';
const RESULT_SHOWN = 2_000;
const json = (v: unknown) => v as Prisma.InputJsonValue;

/** What the assistant is told before every conversation. */
export function systemPrompt(input: { app: string; today: string; locale: string }): string {
  return [
    `You are the assistant inside ${input.app}, a business app used in Saudi Arabia.`,
    `Today is ${input.today} (Asia/Riyadh). Answer in the person's language (${input.locale === 'en' ? 'English' : 'Arabic'}), briefly.`,
    'Your tools are the app’s own API routes, called as this person: you see and may change only what they may.',
    'Look things up with the reading tools before you answer; never invent records, numbers or ids.',
    'Amounts in the API are integer halalas: show them as riyals (divide by 100), «ر.س».',
    'To change anything, call the tool once with its exact inputs: it is not run, it is shown to the person, who confirms it. Never say a change is done before they confirm it. One change per answer; ask first when anything is unclear.',
  ].join('\n');
}

/**
 * The input tokens a month's budget counts: what was read from the provider's cache costs a tenth
 * (Claude's prompt caching), so it counts a tenth.
 */
export function billedInput(u: Usage): number {
  const cached = u.cachedInputTokens ?? 0;
  return u.inputTokens - cached + Math.ceil(cached / 10);
}

/** Merges consecutive turns of one side (a confirmation after a proposal, then a new question). */
function joined(messages: AiMessage[]): AiMessage[] {
  const out: AiMessage[] = [];
  for (const m of messages) {
    const last = out.at(-1);
    if (last?.role === m.role) last.content = [...last.content, ...m.content];
    else out.push({ role: m.role, content: [...m.content] });
  }
  return out;
}

const turnOf = (row: MessageRow): AiMessage => ({
  role: row.role === 'assistant' ? 'assistant' : 'user',
  content: row.content as unknown as ContentBlock[],
});

/** What the screen shows of a turn: the words, never the tool calls or their results. */
function shown(row: MessageRow): AssistantMessageDto | null {
  if (row.role === NOTE) return null;
  const text = textOf(row.content as unknown as ContentBlock[]);
  if (!text) return null;
  return {
    id: row.id,
    role: row.role === 'assistant' ? 'assistant' : 'user',
    text,
    createdAt: row.createdAt,
  };
}

/**
 * The assistant: a person asks in their words, the model reads through the API's routes as that
 * person (`AssistantTools`) and answers; a change it wants is never run by it, only kept as a
 * proposal the person confirms (then run as them) or dismisses. Each organization's tokens are
 * counted against AI_MONTHLY_TOKENS, and what it all costs against the app's limits (`AiCalls`).
 */
@Injectable()
export class AssistantService implements IAssistantService {
  constructor(
    @Inject(ASSISTANT_REPOSITORY) private readonly repo: IAssistantRepository,
    private readonly calls: AiCalls,
    private readonly tools: AssistantTools,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  private month(): string {
    return businessToday(this.now()).slice(0, 7);
  }

  async status(caller: AssistantCaller): Promise<AssistantStatusDto> {
    const { enabled, model } = await this.calls.status('assistant');
    return {
      enabled,
      model,
      used: await this.repo.used(caller.scopeId, this.month()),
      limit: this.env.AI_MONTHLY_TOKENS || null,
    };
  }

  async conversations(
    caller: AssistantCaller,
    q: { page: number; limit: number },
  ): Promise<Paginated<AssistantConversationSummaryDto>> {
    const { rows, total } = await this.repo.list(caller.principal.userId, caller.scopeId, {
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(
      rows.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })),
      total,
      q.page,
      q.limit,
    );
  }

  async conversation(caller: AssistantCaller, id: string): Promise<AssistantConversationDto> {
    const row = await this.find(caller, id);
    const messages = (await this.repo.messages(id))
      .map(shown)
      .filter((m): m is AssistantMessageDto => m !== null);
    return {
      id: row.id,
      title: row.title,
      updatedAt: row.updatedAt,
      messages,
      proposal: (row.proposal ?? null) as AssistantProposalDto | null,
    };
  }

  async send(
    caller: AssistantCaller,
    conversationId: string | null,
    text: string,
  ): Promise<AssistantReplyDto> {
    if (!(await this.calls.status('assistant')).enabled)
      throw AppError.of(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.ASSISTANT_DISABLED,
        'The assistant is off',
      );
    const month = this.month();
    const limit = this.env.AI_MONTHLY_TOKENS;
    if (limit > 0 && (await this.repo.used(caller.scopeId, month)) >= limit)
      throw AppError.of(
        HttpStatus.TOO_MANY_REQUESTS,
        ERROR_CODES.ASSISTANT_BUDGET_EXCEEDED,
        'This month’s assistant tokens are spent',
        { meta: { limit } },
      );

    const words = text.trim();
    const question: AiMessage = { role: 'user', content: [{ type: 'text', text: words }] };
    const visible = this.tools.visible(caller.can);
    const byName = new Map(visible.map((t) => [t.name, t]));
    const { conversation, result } = await this.calls.with('assistant', async (model, onUsage) => {
      const conversation = conversationId
        ? await this.find(caller, conversationId)
        : await this.repo.create(
            caller.principal.userId,
            caller.scopeId,
            cutText(words, TITLE_LENGTH),
          );
      const history = (await this.repo.messages(conversation.id)).map(turnOf);
      const result = await runAssistant({
        model,
        system: systemPrompt({
          app: this.env.APP_NAME,
          today: businessToday(this.now()),
          locale: caller.locale,
        }),
        messages: trimHistory(joined([...history, question])),
        tools: AssistantTools.forModel(visible),
        isReadOnly: (name) => byName.get(name)?.annotations.readOnlyHint === true,
        execute: (name, input) => this.tools.call(byName.get(name)!, input, caller.headers),
        onUsage: async (u) => {
          await onUsage(u);
          await this.repo.spend(caller.scopeId, month, billedInput(u), u.outputTokens);
        },
      });
      return { conversation, result };
    });

    const tool = result.proposal ? byName.get(result.proposal.name) : undefined;
    const proposal: AssistantProposalDto | null =
      result.proposal && tool
        ? {
            id: result.proposal.toolUseId,
            tool: tool.name,
            title: tool.title,
            method: tool.method,
            path: tool.path,
            input: result.proposal.input,
          }
        : null;
    await this.repo.append(
      conversation.id,
      [question, ...result.newMessages].map((m) => ({ role: m.role, content: json(m.content) })),
      proposal ? json(proposal) : null,
      this.now(),
    );
    return {
      conversationId: conversation.id,
      text: result.text,
      proposal,
      refused: result.stopped === 'refused',
    };
  }

  async confirm(
    caller: AssistantCaller,
    conversationId: string,
    proposalId: string,
  ): Promise<AssistantProposalResultDto> {
    const conversation = await this.find(caller, conversationId);
    const proposal = conversation.proposal as AssistantProposalDto | null;
    // Taken before it runs: a second press of Yes finds nothing left to run.
    if (proposal?.id !== proposalId || !(await this.repo.takeProposal(conversation)))
      throw AppError.of(
        HttpStatus.CONFLICT,
        ERROR_CODES.ASSISTANT_NO_PROPOSAL,
        'No such change waits for a Yes',
        { meta: { pending: proposal && proposal.id !== proposalId ? proposal.id : null } },
      );
    const tool = this.tools.visible(caller.can).find((t) => t.name === proposal.tool);
    const out = tool
      ? await this.tools.call(tool, proposal.input, caller.headers)
      : { text: 'This change is no longer allowed', isError: true, status: 403 };
    const said = `Confirmed: ${proposal.title}. The result (${out.status}): ${cutText(out.text, RESULT_SHOWN)}`;
    await this.repo.append(
      conversation.id,
      [{ role: NOTE, content: json([{ type: 'text', text: said }]) }],
      null,
      this.now(),
    );
    return { ok: !out.isError, status: out.status, text: cutText(out.text, RESULT_SHOWN) };
  }

  async dismiss(caller: AssistantCaller, conversationId: string): Promise<void> {
    const conversation = await this.find(caller, conversationId);
    if (!conversation.proposal)
      throw AppError.conflict(ERROR_CODES.ASSISTANT_NO_PROPOSAL, 'No change waits for a Yes');
    await this.repo.append(
      conversation.id,
      [
        {
          role: NOTE,
          content: json([{ type: 'text', text: 'Declined: do not make that change.' }]),
        },
      ],
      null,
      this.now(),
    );
  }

  async remove(caller: AssistantCaller, id: string): Promise<void> {
    await this.find(caller, id);
    await this.repo.delete(caller.principal.userId, caller.scopeId, id);
  }

  private async find(caller: AssistantCaller, id: string) {
    const row = await this.repo.find(caller.principal.userId, caller.scopeId, id);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Conversation not found');
    return row;
  }
}
