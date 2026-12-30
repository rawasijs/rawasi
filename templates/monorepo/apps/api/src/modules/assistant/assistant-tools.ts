import { Injectable } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { AiTool } from '@rawasi/ai';
import {
  callTool,
  passedHeaders,
  toolsFromOpenApi,
  visibleTools,
  type ApiTool,
  type OpenApiDoc,
} from '@rawasi/mcp';

/** The routes never offered to the assistant: its own, its model's and its key's (and those that answer with whole files). */
const EXCLUDED = [
  /\/assistant(\/|$)/,
  /\/ai(\/|$)/,
  // rawasi:feature spreadsheets
  /\/spreadsheets(\/|$)/,
  /\/export$/,
  // rawasi:end spreadsheets
];

/**
 * The assistant's tools: every route of the API that names its permission (`@RequirePermissions`),
 * read from the API's own document at start (`configureApp`). Each call goes over HTTP to this
 * API as the person, with their token and organization, so the route's guards, validation and
 * activity log apply as for any other call.
 */
@Injectable()
export class AssistantTools {
  private tools: ApiTool[] = [];

  constructor(private readonly http: HttpAdapterHost) {}

  load(document: OpenApiDoc): void {
    this.tools = toolsFromOpenApi(document, { exclude: EXCLUDED }).tools;
  }

  /** The tools whose permissions the person holds. */
  visible(can: (key: string) => boolean): ApiTool[] {
    return visibleTools(this.tools, can);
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
    const server = this.http.httpAdapter.getHttpServer() as {
      address(): { port: number } | string | null;
    };
    const address = server.address();
    if (!address || typeof address === 'string')
      return { text: 'The API is not listening', isError: true, status: 0 };
    return callTool(tool, input, {
      baseUrl: `http://127.0.0.1:${address.port}`,
      headers: passedHeaders(headers),
      maxChars: 20_000,
    });
  }
}
