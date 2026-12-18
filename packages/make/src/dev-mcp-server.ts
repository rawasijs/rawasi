import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { DEV_MCP_INSTRUCTIONS, devTools, type DevTool } from './dev-mcp';

/** An MCP server over the tools: what `rawasi mcp` connects to stdio. */
export function devMcpServer(tools: readonly DevTool[], version: string): Server {
  const server = new Server(
    { name: 'rawasi', version },
    { capabilities: { tools: {} }, instructions: DEV_MCP_INSTRUCTIONS },
  );
  const byName = new Map(tools.map((t) => [t.name, t]));
  server.setRequestHandler(ListToolsRequestSchema, () =>
    Promise.resolve({
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
        annotations: { readOnlyHint: true },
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
      const text = await tool.run(req.params.arguments ?? {});
      return { content: [{ type: 'text' as const, text }] };
    } catch (e) {
      return {
        isError: true,
        content: [{ type: 'text' as const, text: e instanceof Error ? e.message : String(e) }],
      };
    }
  });
  return server;
}

/** `rawasi mcp`: the project's tools on stdin and stdout, until the AI tool closes it. */
export async function serveDevMcp(root: string, version: string): Promise<void> {
  const server = devMcpServer(devTools({ root }), version);
  await server.connect(new StdioServerTransport());
}
