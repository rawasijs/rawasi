import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, mountDocs } from './bootstrap';
import { ENV, type Env } from './config/env';

async function main() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const env = app.get<Env>(ENV);
  configureApp(app, env);
  mountDocs(app, env);
  await app.listen(env.PORT);
  new Logger('Bootstrap').log(`Listening on ${env.PORT}`);
}

void main();
