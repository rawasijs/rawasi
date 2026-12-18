Every permissioned route as an MCP tool.

- `toolsFromOpenApi(document, { exclude })`: a route becomes a tool only when it names its
  permission (`x-permissions` from `@RequirePermissions`); people-only routes and file uploads are
  left out and listed in `excluded`.
- `visibleTools(tools, can)` for the caller; `callTool` calls the route over HTTP **as the caller**
  (`passedHeaders`: their token, language, request id, organization), so guards, validation and the
  activity log apply. Never call services directly from a tool.
- `handleMcpRequest` serves the Streamable HTTP endpoint, stateless.
- A route's `@ApiOperation` summary is what a model reads to choose it: write it for that reader.
