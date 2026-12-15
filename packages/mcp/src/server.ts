import type { IncomingMessage, ServerResponse } from 'node:http';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { callTool, ToolInputError, type CallOptions } from './call';
import type { ApiTool } from './openapi-tools';

export interface McpRequestOptions {
  name: string;
  version: string;
  /** What the assistant reads first: what the system is and how writes work. */
  instructions?: string;
  /** The tools this caller may see (see `visibleTools`). */
  tools: readonly ApiTool[];
  call: CallOptions;
}

/** One MCP server for one request (stateless): lists the caller's tools and calls them as the caller. */
export function createMcpServer(options: McpRequestOptions): Server {
  const server = new Server(
    { name: options.name, version: options.version },
    {
      capabilities: { tools: {} },
      ...(options.instructions ? { instructions: options.instructions } : {}),
    },
  );
  const byName = new Map(options.tools.map((t) => [t.name, t]));

  server.setRequestHandler(ListToolsRequestSchema, () =>
    Promise.resolve({
      tools: options.tools.map((t) => ({
        name: t.name,
        title: t.title,
        description: t.description,
        inputSchema: t.inputSchema,
        annotations: t.annotations,
      })),
    }),
  );

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const tool = byName.get(req.params.name);
    if (!tool)
      return {
        isError: true,
        content: [{ type: 'text' as const, text: `Unknown tool: ${req.params.name}` }],
      };
    try {
      const result = await callTool(tool, req.params.arguments ?? {}, options.call);
      return { isError: result.isError, content: [{ type: 'text' as const, text: result.text }] };
    } catch (e) {
      const text = e instanceof ToolInputError ? e.message : 'The tool call failed';
      return { isError: true, content: [{ type: 'text' as const, text }] };
    }
  });
  return server;
}

/**
 * Handles `POST /mcp` (Streamable HTTP, stateless, JSON answers). Call it from a controller route
 * that requires sign-in, with the already-parsed body.
 */
export async function handleMcpRequest(
  req: IncomingMessage,
  res: ServerResponse,
  body: unknown,
  options: McpRequestOptions,
): Promise<void> {
  const server = createMcpServer(options);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, body);
}
