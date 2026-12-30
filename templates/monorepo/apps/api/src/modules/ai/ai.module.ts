import { Module } from '@nestjs/common';
import { AiCalls } from './ai-calls';
import { MODEL_FROM, modelFrom } from './ai-model';
import { AiSettingsRepository } from './ai-settings.repository';
import { AiSettingsService } from './ai-settings.service';
import { AiUsageRepository } from './ai-usage.repository';
import { AiUsageService } from './ai-usage.service';
import { AiController } from './ai.controller';
import { AI_SETTINGS_REPOSITORY, AI_SETTINGS_SERVICE } from './interfaces/ai-settings.interface';
import { AI_USAGE_REPOSITORY, AI_USAGE_SERVICE } from './interfaces/ai-usage.interface';

/** The app's AI model: set once in the admin, called through `AiCalls` by whatever speaks to it. */
@Module({
  controllers: [AiController],
  providers: [
    { provide: MODEL_FROM, useValue: modelFrom },
    { provide: AI_SETTINGS_REPOSITORY, useClass: AiSettingsRepository },
    { provide: AI_SETTINGS_SERVICE, useClass: AiSettingsService },
    { provide: AI_USAGE_REPOSITORY, useClass: AiUsageRepository },
    { provide: AI_USAGE_SERVICE, useClass: AiUsageService },
    AiCalls,
  ],
  exports: [AiCalls],
})
export class AiModule {}
