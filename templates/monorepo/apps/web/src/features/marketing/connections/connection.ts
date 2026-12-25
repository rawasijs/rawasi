import type { MarketingConnection, MarketingProvider } from '@starter/api-types';
import type { Tone } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import type { IconName } from '@/components/Icon';

/** The platforms told of each request from the API, in the admin. */
export const CONNECTIONS = '/marketing/connections';
export const CONNECTIONS_KEY = [...keys.marketing, 'connections'] as const;
export const DELIVERIES = '/marketing/deliveries';

const ICONS: Record<MarketingProvider, IconName> = {
  meta: 'megaphone',
  tiktok: 'megaphone',
  snapchat: 'megaphone',
  ga4: 'chart',
  webhook: 'link',
};
export const PROVIDERS = Object.keys(ICONS) as MarketingProvider[];
export const providerIcon = (provider: MarketingProvider) => ICONS[provider];

/** How a connection stands: told, turned off, set up in part, or not at all. */
export function statusOf(c: MarketingConnection): {
  key: 'live' | 'off' | 'missing' | 'none';
  tone: Tone;
} {
  if (c.ready) return c.enabled ? { key: 'live', tone: 'brand' } : { key: 'off', tone: 'stone' };
  return c.enabled || c.hasSecret
    ? { key: 'missing', tone: 'amber' }
    : { key: 'none', tone: 'plain' };
}

/** One of them, by its name in the address. */
export async function readConnection(provider: string) {
  const all = await api.marketing.connections.list();
  const found = all.find((c) => c.provider === provider) ?? all[0]!;
  return { ...found, id: found.provider };
}
export type Connection = Awaited<ReturnType<typeof readConnection>>;

/** Why something did not arrive, where it is one of our own reasons and not the platform's words. */
const PROBLEMS = [
  'not_connected',
  'record_gone',
  'timeout',
  'no_answer',
  'url_not_allowed',
] as const;
export const ownProblem = (problem: string | null) =>
  PROBLEMS.find((p) => p === problem?.split(':')[0]);
