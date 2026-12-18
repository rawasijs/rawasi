import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env';
import { AI_MODEL, aiModel } from './ai-model';
import { AssistantController } from './assistant.controller';
import { AssistantRepository } from './assistant.repository';
import { AssistantService } from './assistant.service';
import { AssistantTools } from './assistant-tools';
import { ASSISTANT_REPOSITORY } from './interfaces/assistant.repository.interface';
import { ASSISTANT_SERVICE } from './interfaces/assistant.service.interface';

@Module({
  controllers: [AssistantController],
  providers: [
    { provide: ASSISTANT_REPOSITORY, useClass: AssistantRepository },
    { provide: ASSISTANT_SERVICE, useClass: AssistantService },
    { provide: AI_MODEL, inject: [ENV], useFactory: (env: Env) => aiModel(env) },
    AssistantTools,
  ],
  exports: [AssistantTools],
})
export class AssistantModule {}
