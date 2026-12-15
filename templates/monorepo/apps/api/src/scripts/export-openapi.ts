import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { configureApp, openApiDocument } from '../bootstrap';
import { ENV, type Env } from '../config/env';

/**
 * Writes openapi.json (for the frontends' generated types and the MCP tool list). Runs from the
 * build (`pnpm openapi:export`): Nest's injection needs the decorator metadata tsc emits, which
 * esbuild-based runners (tsx) leave out.
 */
async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app, app.get<Env>(ENV));
  await app.init();
  writeFileSync('openapi.json', JSON.stringify(openApiDocument(app), null, 2) + '\n');
  await app.close();
}

main().catch((e: unknown) => {
  process.stderr.write(
    `OpenAPI export failed: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`,
  );
  process.exitCode = 1;
});
