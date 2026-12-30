/**
 * What of the app calls the model, each with the month's limit it starts with (halalas; null: only
 * the whole app's, if one is written). **To add one:** put it here, name it in `ai.features`
 * (packages/strings) and call the model with `AiCalls.with('<it>', …)`: what it spends and its
 * limit are in the admin by that alone.
 */
export const AI_FEATURES = {
  // rawasi:feature assistant
  /** The assistant inside the app; each organization has its tokens besides (AI_MONTHLY_TOKENS). */
  assistant: null,
  // rawasi:end assistant
  // rawasi:feature visitor-chat
  /** The site's chat with its visitors: anyone may spend it, so it starts with a limit, 75 riyals. */
  'visitor-chat': 7_500,
  // rawasi:end visitor-chat
  // rawasi:feature articles
  /** The articles that write themselves: by a plan nobody watches, so it starts with one too. */
  articles: 7_500,
  // rawasi:end articles
  /** One word asked of the model from its settings, to know that it answers. */
  trial: null,
} as const satisfies Record<string, number | null>;

export type AiFeature = keyof typeof AI_FEATURES;
export const AI_FEATURE_KEYS = Object.keys(AI_FEATURES) as AiFeature[];

/** The whole app's limit, where the features' are kept. */
export const TOTAL = 'total';
