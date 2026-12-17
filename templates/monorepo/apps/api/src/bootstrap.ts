import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApi, setupApp } from '@rawasi/nest-common';
import { documentOrganizationHeader } from '@rawasi/nest-organizations';
import { ORGANIZATION_KEYS } from './common/permissions';
import type { Env } from './config/env';

export const API_PREFIX = 'api/v1';

/** What main.ts and the e2e tests share, so tests run the real pipeline. */
export function configureApp(app: INestApplication, env: Env): void {
  // A long article's blocks outgrow Express's 100 kB default.
  (app as NestExpressApplication).useBodyParser('json', { limit: '2mb' });
  setupApp(app, {
    prefix: API_PREFIX,
    corsOrigins: env.CORS_ORIGINS,
    trustProxyHops: env.TRUST_PROXY_HOPS,
  });
}

/** The API's document: the routes acting in an organization ask for `x-organization-id`. */
export function openApiDocument(app: INestApplication) {
  return documentOrganizationHeader(
    buildOpenApi(app, { title: 'API', apiKey: false }),
    ORGANIZATION_KEYS,
  );
}

/** Swagger UI at /docs, outside production. */
export function mountDocs(app: INestApplication, env: Env): void {
  if (env.NODE_ENV !== 'production') SwaggerModule.setup('docs', app, openApiDocument(app));
}
