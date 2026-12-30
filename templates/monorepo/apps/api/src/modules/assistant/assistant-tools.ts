import { Injectable } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { AiTool } from '@rawasi/ai';
import { callTool, type ApiTool } from '@rawasi/mcp';
import { ApiTools } from '../../common/api-tools';

/** The routes never offered to the assistant: its own, its model's and its key's (and those that answer with whole files). */
const EXCLUDED = [
  /\/assistant(\/|$)/,
  // rawasi:feature connections
  // A program's key is shown to the person who made it, never kept in a conversation.
  /\/v1\/(platform\/)?connections(\/|$)/,
  // rawasi:end connections
  /\/ai(\/|$)/,
  // rawasi:feature spreadsheets
  /\/spreadsheets(\/|$)/,
  /\/export$/,
  // rawasi:end spreadsheets
];

/** The assistant's tools: the API's routes, called as the person, with their token and organization. */
@Injectable()
export class AssistantTools extends ApiTools {
  constructor(http: HttpAdapterHost) {
    super(http, EXCLUDED);
  }

  /** As the model sees them. */
  static forModel(tools: readonly ApiTool[]): AiTool[] {
    return tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    }));
  }

  /** Calls one tool as the person whose request this is. */
  async call(
    tool: ApiTool,
    input: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<{ text: string; isError: boolean; status: number }> {
    const as = this.callAs(headers);
    if (!as) return { text: 'The API is not listening', isError: true, status: 0 };
    return callTool(tool, input, { ...as, maxChars: 20_000 });
  }
}
