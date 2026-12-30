import type { Usage } from '@rawasi/ai';

/** US cents for a million tokens, as the providers list them. */
export interface AiPrice {
  input: number;
  output: number;
  /** What a question longer than `over` tokens costs, where the provider asks more for it. */
  long?: { over: number; input: number; output: number };
}

/** A model's price, and whether anybody gave it: a guess is shown apart from what is known. */
export interface AiPricing {
  price: AiPrice;
  known: boolean;
}

/** Anthropic's list of December 2026, for its own API; any other price is written in the admin. */
export const KNOWN_PRICES: Record<string, AiPrice> = {
  'claude-fable-5-2': { input: 800, output: 4000 },
  'claude-fable-5-1': { input: 1000, output: 5000 },
  'claude-fable-5': { input: 1000, output: 5000 },
  'claude-opus-5-6': { input: 400, output: 2000 },
  'claude-opus-5-5': { input: 400, output: 2000 },
  'claude-opus-5': { input: 500, output: 2500 },
  'claude-opus-4-8': { input: 500, output: 2500 },
  'claude-opus-4-7': { input: 500, output: 2500 },
  'claude-opus-4-6': { input: 500, output: 2500 },
  'claude-sonnet-5-6': { input: 200, output: 1000 },
  'claude-sonnet-5-5': { input: 200, output: 1000 },
  'claude-sonnet-5': { input: 200, output: 1000 },
  'claude-sonnet-4-6': { input: 300, output: 1500 },
  'claude-haiku-5-5': { input: 10, output: 50, long: { over: 100_000, input: 50, output: 250 } },
  'claude-haiku-4-5': { input: 100, output: 500 },
};

/**
 * What a model nobody gave a price is taken for: a dear one. Its tokens count against the limits so,
 * and the admin shows them as an estimate until its price is written. It is never counted as free.
 */
export const DEAR: AiPrice = { input: 1000, output: 5000 };

/** What a model costs: as written in the admin, else as known here, else dear and not known. */
export function pricingOf(model: string, written?: AiPrice): AiPricing {
  if (written && written.input > 0 && written.output > 0) return { price: written, known: true };
  const price = KNOWN_PRICES[model.replace(/-\d{8}$/, '')];
  return price ? { price, known: true } : { price: DEAR, known: false };
}

/**
 * What a call cost, in millionths of a dollar, rounded up. What the provider read from its cache
 * counts a tenth, what it wrote to it a quarter more: near the bill, and not under it.
 */
export function costOf(u: Usage, price: AiPrice): number {
  const cached = u.cachedInputTokens ?? 0;
  const written = u.cacheWriteTokens ?? 0;
  const input = u.inputTokens - cached + cached / 10 + written / 4;
  const at = price.long && u.inputTokens > price.long.over ? price.long : price;
  // tokens × cents ÷ 1,000,000 is cents; × 10,000 is millionths of a dollar.
  return Math.ceil((input * at.input + u.outputTokens * at.output) / 100);
}

/** The riyal is pegged to the dollar: 3.75. Rounded up: something spent is never nothing. */
export const halalasOf = (micros: number): number => Math.ceil((micros * 375) / 1_000_000);
