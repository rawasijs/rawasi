import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApi, setupApp } from '@rawasi/nest-common';
// rawasi:feature organizations
import { documentOrganizationHeader } from '@rawasi/nest-organizations';
import { ORGANIZATION_KEYS } from './common/permissions';
// rawasi:end organizations
import type { Env } from './config/env';
// rawasi:feature assistant
import type { OpenApiDoc } from '@rawasi/mcp';
import { AssistantTools } from './modules/assistant/assistant-tools';
// rawasi:end assistant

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
  });
  // rawasi:feature assistant
  // The assistant's tools: every route that names its permission, from this API's document.
  app.get(AssistantTools).load(openApiDocument(app) as unknown as OpenApiDoc);
  // rawasi:end assistant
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
