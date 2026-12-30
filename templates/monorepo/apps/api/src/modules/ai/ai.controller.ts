import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Put } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { PERMISSIONS } from '../../common/permissions';
import { AiCalls } from './ai-calls';
import {
  AiModelsDto,
  AiSettingsDto,
  ListAiModelsDto,
  UpdateAiSettingsDto,
} from './dto/ai-settings.dto';
import { AiUsageDto, UpdateAiLimitsDto } from './dto/ai-usage.dto';
import { AI_SETTINGS_SERVICE, type IAiSettingsService } from './interfaces/ai-settings.interface';
import { AI_USAGE_SERVICE, type IAiUsageService } from './interfaces/ai-usage.interface';

/** The app's AI model, and what it costs: the staff's, whatever the organization. */
@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(
    @Inject(AI_SETTINGS_SERVICE) private readonly settings: IAiSettingsService,
    @Inject(AI_USAGE_SERVICE) private readonly usage: IAiUsageService,
    private readonly calls: AiCalls,
  ) {}

  @Get('settings')
  @RequirePermissions(PERMISSIONS.aiSettings.view)
  @ApiOperation({ summary: 'The AI model the app uses (its key is never shown)' })
  @ApiOkResponse({ type: AiSettingsDto })
  get() {
    return this.settings.get();
  }

  @Put('settings')
  @RequirePermissions(PERMISSIONS.aiSettings.update)
  @ApiOperation({ summary: 'Choose the AI model, its key and its price' })
  @ApiOkResponse({ type: AiSettingsDto })
  update(@Body() dto: UpdateAiSettingsDto) {
    return this.settings.update(dto);
  }

  @Post('settings/models')
  @RequirePermissions(PERMISSIONS.aiSettings.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'The models a provider offers this key, to choose one' })
  @ApiOkResponse({ type: AiModelsDto })
  @ApiBadGatewayResponse({ description: 'AI_PROVIDER_ERROR (`meta.status`: the provider’s)' })
  models(@Body() dto: ListAiModelsDto) {
    return this.settings.models(dto);
  }

  @Post('settings/test')
  @RequirePermissions(PERMISSIONS.aiSettings.update)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Ask the model for one word, to know that it answers' })
  @ApiNoContentResponse()
  @ApiServiceUnavailableResponse({ description: 'AI_DISABLED' })
  @ApiTooManyRequestsResponse({ description: 'AI_LIMIT_REACHED' })
  @ApiBadGatewayResponse({ description: 'AI_PROVIDER_ERROR (`meta.status`: the provider’s)' })
  async test() {
    await this.calls.ask(
      'trial',
      {
        messages: [{ role: 'user', content: [{ type: 'text', text: 'Answer with one word: ok' }] }],
        maxTokens: 1_000,
      },
      { timeoutMs: 30_000, expect: { inputTokens: 20, outputTokens: 1_000 } },
    );
  }

  @Get('usage')
  @RequirePermissions(PERMISSIONS.aiUsage.view)
  @ApiOperation({ summary: 'What the AI cost this month: by feature, by day, against the limits' })
  @ApiOkResponse({ type: AiUsageDto })
  spent() {
    return this.usage.get();
  }

  @Put('usage/limits')
  @RequirePermissions(PERMISSIONS.aiUsage.update)
  @ApiOperation({ summary: 'The most the AI may cost a month: all of it, and each feature' })
  @ApiOkResponse({ type: AiUsageDto })
  limits(@Body() dto: UpdateAiLimitsDto) {
    return this.usage.setLimits(dto);
  }
}
