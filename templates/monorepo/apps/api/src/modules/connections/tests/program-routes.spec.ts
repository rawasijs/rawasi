import type { HttpAdapterHost } from '@nestjs/core';
import type { OpenApiDoc } from '@rawasi/mcp';
import { describe, expect, it } from 'vitest';
import { ApiRoutes } from '../api-log/api-routes';
import { McpTools } from '../mcp-tools';
import { me } from './fixtures';

const op = (operationId: string, permissions: object, more: object = {}) => ({
  operationId,
  'x-permissions': permissions,
  ...more,
});
const body = (name: string) => ({
  requestBody: {
    content: { 'application/json': { schema: { $ref: `#/components/schemas/${name}` } } },
  },
});
const document: OpenApiDoc = {
  paths: {
    '/api/v1/users': {
      get: op('Users_list', { all: ['users:view'] }, { summary: 'List people' }),
      post: op('Users_create', { all: ['users:create'] }, body('Person')),
    },
    '/api/v1/teams': {
      patch: op('Teams_update', { all: ['teams:update'] }, body('Team')),
      // Any of several, one of them a person's only: the guard refuses a program all the same.
      get: op('Teams_any', { any: ['teams:view', 'users:create'] }),
    },
    '/api/v1/teams/pdf': {
      get: op(
        'Teams_pdf',
        { all: ['teams:view'] },
        {
          responses: { 200: { content: { 'application/pdf': {} } } },
        },
      ),
    },
    '/api/v1/open': { get: { operationId: 'Open_get' } },
  },
  components: {
    schemas: {
      Team: {
        properties: { name: { type: 'string' }, lead: { $ref: '#/components/schemas/Lead' } },
        required: ['name'],
      },
      Lead: { type: 'object' },
      Person: { type: 'object' },
    },
  },
};

describe('the routes a program may call', () => {
  it('are tools: none that only a person may call, none that answers with a file', () => {
    const tools = new McpTools({} as HttpAdapterHost);
    tools.load(document);
    const named = (...permissions: string[]) =>
      tools.for({ ...me, type: 'api-key', permissions }).map((t) => t.name);
    expect(named('users:view', 'users:create', 'teams:view', 'teams:update')).toEqual([
      'Users_list',
      'Teams_update',
    ]);
    expect(named('teams:view')).toEqual([]);
  });

  it('are documented by what a key there may hold, with the shapes they use and no other', () => {
    const routes = new ApiRoutes();
    routes.load(document);
    expect(routes.list(['teams:view', 'teams:update']).map((r) => `${r.method} ${r.path}`)).toEqual(
      ['PATCH /api/v1/teams', 'GET /api/v1/teams/pdf'],
    );
    expect(routes.list(['teams:update'])[0]!.fields).toContainEqual({
      name: 'name',
      in: 'body',
      type: 'string',
      required: true,
      description: null,
    });
    const file = routes.openApi('https://app.acme.sa', ['teams:update']);
    expect(Object.keys(file.paths)).toEqual(['/api/v1/teams']);
    expect(Object.keys(file.components.schemas)).toEqual(['Lead', 'Team']);
    expect(routes.resourceOf('GET', '/api/v1/users')?.key).toBe('users');
    expect(routes.resourceOf('POST', '/api/v1/users')).toBeNull();
  });
});
