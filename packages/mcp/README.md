# @rawasi/mcp

Every API route an MCP tool.

```bash
pnpm add @rawasi/mcp
```

```ts
const { tools, excluded } = toolsFromOpenApi(buildOpenApi(app, { title }), {
  exclude: ['Mcp_handle'],
});
// in the MCP route (signed in):
await handleMcpRequest(req, res, body, {
  name: 'acme',
  version: '1',
  tools: visibleTools(tools, can),
  call: { baseUrl: 'http://127.0.0.1:3000', headers: passedHeaders(req.headers) },
});
```

Routes become tools through `@RequirePermissions` (it writes `x-permissions`); each call goes to
the route over HTTP as the caller, so guards, validation and audit apply.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
