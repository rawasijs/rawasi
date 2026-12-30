import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AssistantController } from './assistant.controller';
import { AssistantRepository } from './assistant.repository';
import { AssistantService } from './assistant.service';
import { AssistantTools } from './assistant-tools';
import { ASSISTANT_REPOSITORY } from './interfaces/assistant.repository.interface';
import { ASSISTANT_SERVICE } from './interfaces/assistant.service.interface';

@Module({
  imports: [AiModule],
  controllers: [AssistantController],
  providers: [
    { provide: ASSISTANT_REPOSITORY, useClass: AssistantRepository },
    { provide: ASSISTANT_SERVICE, useClass: AssistantService },
    AssistantTools,
  ],
  exports: [AssistantTools],
})
export class AssistantModule {}
