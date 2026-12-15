import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

export interface OpenApiOptions {
  title: string;
  description?: string;
  version?: string;
  /** Declare the `x-api-key` header scheme too (default true). */
  apiKey?: boolean;
}

/**
 * The OpenAPI document, built in one place so `main.ts`, the exported `openapi.json`, generated
 * client types and an MCP tool list all read the same thing. Operation ids are
 * `Controller_method`, stable across builds.
 */
export function buildOpenApi(app: INestApplication, options: OpenApiOptions): OpenAPIObject {
  let builder = new DocumentBuilder()
    .setTitle(options.title)
    .setVersion(options.version ?? '1')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token');
  if (options.description) builder = builder.setDescription(options.description);
  if (options.apiKey ?? true) {
    builder = builder.addApiKey({ type: 'apiKey', in: 'header', name: 'x-api-key' }, 'api-key');
  }
  return SwaggerModule.createDocument(app, builder.build(), {
    operationIdFactory: (controller: string, method: string) =>
      `${controller.replace(/Controller$/, '')}_${method}`,
  });
}
