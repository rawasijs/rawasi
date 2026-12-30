import type { AiModel } from '@rawasi/ai';
import { vi } from 'vitest';
import { AiCalls } from '../ai-calls';
import { pricingOf } from '../ai-price';
import type { IAiUsageService } from '../interfaces/ai-usage.interface';

/** `AiCalls` over a model of the test's own (null: none is set), with room in every limit. */
export function callsOver(model: AiModel | null) {
  const usage = {
    against: vi.fn().mockResolvedValue({ used: 0, limit: null }),
    hold: vi.fn().mockResolvedValue(() => Promise.resolve()),
    spend: vi.fn().mockResolvedValue(undefined),
    get: vi.fn(),
    setLimits: vi.fn(),
  } satisfies IAiUsageService;
  const setup = { model, name: model && 'test-model', pricing: pricingOf('claude-opus-5-6') };
  const settings = {
    setup: vi.fn().mockResolvedValue(setup),
    get: vi.fn(),
    update: vi.fn(),
    models: vi.fn(),
  };
  return { calls: new AiCalls(settings, usage), usage, settings };
}
