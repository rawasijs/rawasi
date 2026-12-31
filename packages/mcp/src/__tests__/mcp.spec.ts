import { createServer, type Server as HttpServer } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { callTool, passedHeaders, ToolInputError } from '../call';
import { toolsFromOpenApi, visibleTools, type OpenApiDoc } from '../openapi-tools';
import { handleMcpRequest } from '../server';

const doc: OpenApiDoc = {
  paths: {
    '/api/tasks': {
      get: {
        operationId: 'Tasks_list',
        summary: 'List tasks',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'status', in: 'query', schema: { type: 'array', items: { type: 'string' } } },
        ],
        'x-permissions': { all: ['tasks:view'] },
      },
      post: {
        operationId: 'Tasks_create',
        summary: 'Create a task',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateTask' } } },
        },
        'x-permissions': { all: ['tasks:create'] },
      },
    },
    '/api/tasks/{id}': {
      delete: {
        operationId: 'Tasks_remove',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        'x-permissions': { all: ['tasks:delete'] },
      },
    },
    '/api/reports/query': {
      post: {
        operationId: 'Reports_query',
        'x-read-only': true,
        'x-permissions': { any: ['reports:view'] },
      },
    },
    '/api/me': { get: { operationId: 'Me_get', 'x-person-only': true } },
    '/api/forgotten': { get: { operationId: 'Forgotten_get' } },
    '/api/files': {
      post: {
        operationId: 'Files_upload',
        requestBody: { content: { 'multipart/form-data': { schema: {} } } },
        'x-permissions': { all: ['files:create'] },
      },
    },
    '/api/mcp': { post: { operationId: 'Mcp_handle', 'x-permissions': { all: ['mcp:use'] } } },
  },
  components: {
    schemas: {
      CreateTask: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string' },
          parent: { $ref: '#/components/schemas/CreateTask' },
        },
      },
    },
  },
};

describe('toolsFromOpenApi', () => {
  const { tools, excluded } = toolsFromOpenApi(doc, { exclude: ['Mcp_handle'] });
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

  it('makes a tool of every permissioned route and says why the rest are not', () => {
    expect(tools.map((t) => t.name).sort()).toEqual([
      'Reports_query',
      'Tasks_create',
      'Tasks_list',
      'Tasks_remove',
    ]);
    expect(excluded).toEqual([
      { method: 'GET', path: '/api/me', reason: 'person-only' },
      { method: 'GET', path: '/api/forgotten', reason: 'no-permission' },
      { method: 'POST', path: '/api/files', reason: 'file-upload' },
      { method: 'POST', path: '/api/mcp', reason: 'excluded' },
    ]);
  });
  it('builds input schemas with refs resolved and recursion cut', () => {
    expect(byName.Tasks_create?.inputSchema).toMatchObject({
      required: ['body'],
      properties: {
        body: {
          required: ['title'],
          properties: { parent: { description: 'CreateTask (recursive)' } },
        },
      },
    });
    expect(byName.Tasks_remove?.inputSchema.required).toEqual(['id']);
  });
  it('marks reads, read-only queries and deletes', () => {
    expect(byName.Tasks_list?.annotations.readOnlyHint).toBe(true);
    expect(byName.Reports_query?.annotations.readOnlyHint).toBe(true);
    expect(byName.Tasks_remove?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
    });
  });
  it('shows each caller only the tools it may use', () => {
    const can = (k: string) => ['tasks:view', 'reports:view'].includes(k);
    expect(
      visibleTools(tools, can)
        .map((t) => t.name)
        .sort(),
    ).toEqual(['Reports_query', 'Tasks_list']);
  });
});

describe('callTool', () => {
  const { tools } = toolsFromOpenApi(doc);
  const tool = (n: string) => tools.find((t) => t.name === n)!;

  it('never lets a path parameter turn the call into another route', async () => {
    const fetchMock = vi.fn();
    for (const id of ['.', '..'])
      await expect(
        callTool(
          tool('Tasks_remove'),
          { id },
          { baseUrl: 'http://x', headers: {}, fetch: fetchMock },
        ),
      ).rejects.toBeInstanceOf(ToolInputError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the route as the caller with path, query and body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"data":[]}', { status: 200 }));
    const r = await callTool(
      tool('Tasks_list'),
      { page: 2, status: ['open', 'done'], ignored: 'x' },
      {
        baseUrl: 'http://127.0.0.1:3000/',
        headers: { authorization: 'Bearer t' },
        fetch: fetchMock,
      },
    );
    expect(r).toEqual({ isError: false, status: 200, text: '{"data":[]}' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:3000/api/tasks?page=2&status=open&status=done',
    );
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'GET',
      headers: { authorization: 'Bearer t' },
    });
  });
  it('encodes path params and reports errors from the route', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('{"statusCode":403}', { status: 403 }));
    const r = await callTool(
      tool('Tasks_remove'),
      { id: 'a/b' },
      { baseUrl: 'http://x', headers: {}, fetch: fetchMock },
    );
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://x/api/tasks/a%2Fb');
    expect(r.isError).toBe(true);
  });
  it('refuses a missing path parameter without calling', async () => {
    await expect(
      callTool(tool('Tasks_remove'), {}, { baseUrl: 'http://x', headers: {}, fetch: vi.fn() }),
    ).rejects.toBeInstanceOf(ToolInputError);
  });
  it('cuts long answers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('x'.repeat(50)));
    const r = await callTool(
      tool('Tasks_list'),
      {},
      { baseUrl: 'http://x', headers: {}, fetch: fetchMock, maxChars: 10 },
    );
    expect(r.text.startsWith('xxxxxxxxxx\n… (cut at 10')).toBe(true);
  });
  it('passes only the caller headers that matter', () => {
    expect(
      passedHeaders({
        authorization: 'Bearer t',
        cookie: 'c',
        'x-request-id': ['r1'],
        'x-organization-id': 'o1',
      }),
    ).toEqual({ authorization: 'Bearer t', 'x-request-id': 'r1', 'x-organization-id': 'o1' });
  });
});

describe('handleMcpRequest over Streamable HTTP', () => {
  let api: HttpServer;
  let mcp: HttpServer;
  let apiUrl = '';
  let mcpUrl = '';
  const seen: { url?: string; auth?: string; body?: string } = {};

  beforeAll(async () => {
    api = createServer((req, res) => {
      let body = '';
      req.on('data', (c: Buffer) => (body += c.toString()));
      req.on('end', () => {
        Object.assign(seen, { url: req.url, auth: req.headers.authorization, body });
        res.setHeader('content-type', 'application/json');
        res.end('{"id":"t1"}');
      });
    });
    await new Promise<void>((r) => api.listen(0, '127.0.0.1', r));
    apiUrl = `http://127.0.0.1:${(api.address() as { port: number }).port}`;

    const { tools } = toolsFromOpenApi(doc);
    mcp = createServer((req, res) => {
      let raw = '';
      req.on('data', (c: Buffer) => (raw += c.toString()));
      req.on('end', () => {
        const can = (k: string) => k.startsWith('tasks:');
        void handleMcpRequest(req, res, raw ? JSON.parse(raw) : undefined, {
          name: 'test',
          version: '1',
          tools: visibleTools(tools, can),
          call: { baseUrl: apiUrl, headers: passedHeaders(req.headers) },
        });
      });
    });
    await new Promise<void>((r) => mcp.listen(0, '127.0.0.1', r));
    mcpUrl = `http://127.0.0.1:${(mcp.address() as { port: number }).port}/mcp`;
  });
  afterAll(async () => {
    await new Promise((r) => api.close(r));
    await new Promise((r) => mcp.close(r));
  });

  it('lists the caller’s tools and calls one with their credentials', async () => {
    const client = new Client({ name: 'test-client', version: '1' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(mcpUrl), {
        requestInit: { headers: { authorization: 'Bearer caller' } },
      }),
    );
    const listed = await client.listTools();
    expect(listed.tools.map((t) => t.name).sort()).toEqual([
      'Tasks_create',
      'Tasks_list',
      'Tasks_remove',
    ]);
    const result = await client.callTool({
      name: 'Tasks_create',
      arguments: { body: { title: 'Call the client' } },
    });
    expect(result.isError).toBe(false);
    expect(seen).toEqual({
      url: '/api/tasks',
      auth: 'Bearer caller',
      body: '{"title":"Call the client"}',
    });
    await client.close();
  });
});
