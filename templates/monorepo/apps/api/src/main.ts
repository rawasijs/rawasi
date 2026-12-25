import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, mountDocs } from './bootstrap';
import { ENV, type Env } from './config/env';

async function main() {
  // rawBody: payment gateways sign the webhook's body as it came.
  const app = await NestFactory.create(AppModule, { bufferLogs: false, rawBody: true });
  const env = app.get<Env>(ENV);
  configureApp(app, env);
  mountDocs(app, env);
  if (env.HOST) await app.listen(env.PORT, env.HOST);
  else await app.listen(env.PORT);
  new Logger('Bootstrap').log(`Listening on ${env.HOST ?? '*'}:${env.PORT}`);
}

void main();
