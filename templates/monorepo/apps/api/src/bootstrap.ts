import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApi, setupApp } from '@rawasi/nest-common';
// rawasi:feature organizations
import { documentOrganizationHeader } from '@rawasi/nest-organizations';
import { ORGANIZATION_KEYS } from './common/permissions';
// rawasi:end organizations
import type { Env } from './config/env';
// rawasi:feature accounts
import { PROBLEMS, type IProblems } from './modules/problems/interfaces/problems.interface';
// rawasi:end accounts
// rawasi:feature assistant|connections
import type { OpenApiDoc } from '@rawasi/mcp';
// rawasi:end assistant|connections
// rawasi:feature assistant
import { AssistantTools } from './modules/assistant/assistant-tools';
// rawasi:end assistant
// rawasi:feature connections
import type { ServerResponse } from 'node:http';
import { wellKnown } from './modules/connections/addresses';
import { answerJson } from './modules/connections/answer-json';
import { ApiRoutes } from './modules/connections/api-log/api-routes';
import { McpTools } from './modules/connections/mcp-tools';
// rawasi:end connections

export const API_PREFIX = 'api/v1';

/** What main.ts and the e2e tests share, so tests run the real pipeline. */
export function configureApp(app: INestApplication, env: Env): void {
  // A long article's blocks outgrow Express's 100 kB default.
  (app as NestExpressApplication).useBodyParser('json', { limit: '2mb' });
  setupApp(app, {
    prefix: API_PREFIX,
    corsOrigins: env.CORS_ORIGINS,
    trustProxyHops: env.TRUST_PROXY_HOPS,
    // Every request's text cleaned before validation: direction marks and zero-width spaces
    // pasted from chats removed, trimmed, Arabic digits in numeric values read as Latin.
    cleanInput: true,
    // rawasi:feature accounts
    onError: (error, at) => app.get<IProblems>(PROBLEMS).request(error, at),
    // rawasi:end accounts
  });
  // rawasi:feature assistant|connections
  const document = openApiDocument(app) as unknown as OpenApiDoc;
  // rawasi:end assistant|connections
  // rawasi:feature assistant
  // The assistant's tools: every route that names its permission, from this API's document.
  app.get(AssistantTools).load(document);
  // rawasi:end assistant
  // rawasi:feature connections
  // The outside programs' tools, and the same routes documented for the company's own systems.
  app.get(McpTools).load(document);
  app.get(ApiRoutes).load(document);
  // How a program (Claude, ChatGPT…) finds its way in, at the domain's root, where it looks.
  const http = app.getHttpAdapter();
  for (const [path, answer] of Object.entries(wellKnown(env)))
    http.get(path, (_req: unknown, res: ServerResponse) =>
      answerJson(res, 200, answer, {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'max-age=300',
      }),
    );
  // rawasi:end connections
}

/** The API's document: what the apps' types are made from. */
export function openApiDocument(app: INestApplication) {
  const document = buildOpenApi(app, { title: 'API', apiKey: false });
  // rawasi:feature organizations
  // The routes acting in an organization ask for `x-organization-id`.
  documentOrganizationHeader(document, ORGANIZATION_KEYS);
  // rawasi:end organizations
  return document;
}

/** Swagger UI at /docs, outside production. */
export function mountDocs(app: INestApplication, env: Env): void {
  if (env.NODE_ENV !== 'production') SwaggerModule.setup('docs', app, openApiDocument(app));
}
