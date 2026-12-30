import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AiProviderError, type AiModel, type ModelRequest, type Usage } from '@rawasi/ai';
import { UrlNotAllowedError } from '@rawasi/server';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import type { AiFeature } from './ai-features';
import { AI_SETTINGS_SERVICE, type IAiSettingsService } from './interfaces/ai-settings.interface';
import { AI_USAGE_SERVICE, type IAiUsageService } from './interfaces/ai-usage.interface';

export interface AiCallOptions {
  /** How long the model may take over one answer: for a job no one waits on. */
  timeoutMs?: number;
  /** About how many tokens the work takes: kept aside from the limit until it is done. */
  expect?: Usage;
}

/** A question with some reading behind it, and an answer with some thinking before it. */
const USUAL: Usage = { inputTokens: 20_000, outputTokens: 4_000 };

/**
 * Every call to the model goes through here, named by the feature that makes it (`ai-features.ts`):
 * the model is set, the month's limits leave room, and what the call cost is counted.
 */
@Injectable()
export class AiCalls {
  constructor(
    @Inject(AI_SETTINGS_SERVICE) private readonly settings: IAiSettingsService,
    @Inject(AI_USAGE_SERVICE) private readonly usage: IAiUsageService,
  ) {}

  /** Whether a model is set, which, and whether this feature has reached a limit of the month. */
  async status(feature: AiFeature): Promise<{
    enabled: boolean;
    model: string | null;
    spent: boolean;
  }> {
    const [{ model, name }, { used, limit }] = await Promise.all([
      this.settings.setup(),
      this.usage.against(feature),
    ]);
    return { enabled: model !== null, model: name, spent: limit !== null && used >= limit };
  }

  /**
   * Runs `work` with the model, what it spends counted as it goes (`onUsage` after each answer).
   * AI_DISABLED while no model is set, AI_LIMIT_REACHED once the month's limit is spent; a provider
   * that failed is AI_PROVIDER_ERROR.
   */
  async with<T>(
    feature: AiFeature,
    work: (model: AiModel, onUsage: (u: Usage) => Promise<void>) => Promise<T>,
    { timeoutMs, expect = USUAL }: AiCallOptions = {},
  ): Promise<T> {
    const { model, pricing } = await this.settings.setup({ timeoutMs });
    if (!model)
      throw AppError.of(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.AI_DISABLED,
        'No AI model is set',
      );
    const release = await this.usage.hold(feature, expect, pricing);
    try {
      return await work(model, (u) => this.usage.spend(feature, u, pricing));
    } catch (e) {
      throw providerFailure(e);
    } finally {
      await release();
    }
  }

  /** One question, one answer. */
  ask(feature: AiFeature, request: ModelRequest, options?: AiCallOptions) {
    return this.with(
      feature,
      async (model, onUsage) => {
        const answer = await model.complete(request);
        await onUsage(answer.usage);
        return answer;
      },
      options,
    );
  }
}

/**
 * A provider that failed, as this API tells it, with the provider's own status (null: it could not
 * be reached, or its address is not one this server calls); any other error as it was.
 */
export function providerFailure(e: unknown): unknown {
  const unreachable = e instanceof UrlNotAllowedError;
  if (!unreachable && !(e instanceof AiProviderError)) return e;
  return AppError.of(
    HttpStatus.BAD_GATEWAY,
    ERROR_CODES.AI_PROVIDER_ERROR,
    'The AI model did not answer; try again',
    { meta: { status: unreachable ? null : e.status } },
  );
}
