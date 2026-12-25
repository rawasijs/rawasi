import type { CreateMarketingSpend, MarketingSpend } from '@starter/api-types';
import { isCivilDate, parseSar, parseWhole, sarInput, today } from '@starter/shared';
import { keys } from '@/api/keys';
import type { Checked } from '@/components/records/useRecord';

/** What was spent on adverts, in the admin. */
export const SPENDS = '/marketing/spends';
export const SPENDS_KEY = [...keys.marketing, 'spends'] as const;

/** What was spent on a channel over some days, as its form holds it. */
export interface SpendValues {
  channel: string;
  campaign: string;
  startsOn: string;
  endsOn: string;
  amount: string;
  clicks: string;
  impressions: string;
  note: string;
}

export const spendStart = (s: MarketingSpend | undefined): SpendValues => ({
  channel: s?.channel ?? '',
  campaign: s?.campaign ?? '',
  startsOn: s?.startsOn ?? today(),
  endsOn: s?.endsOn ?? today(),
  amount: sarInput(s?.amount),
  clicks: s?.clicks?.toString() ?? '',
  impressions: s?.impressions?.toString() ?? '',
  note: s?.note ?? '',
});

export function spendCheck(v: SpendValues): Checked<SpendValues, CreateMarketingSpend> {
  const errors: Checked<SpendValues, never>['errors'] = {};
  if (!v.channel) errors.channel = 'common.required';
  const amount = parseSar(v.amount);
  if (!v.amount.trim()) errors.amount = 'common.required';
  // Nothing spent is nothing to write down.
  else if (!amount) errors.amount = 'common.invalidAmount';
  for (const day of ['startsOn', 'endsOn'] as const)
    if (!isCivilDate(v[day])) errors[day] = v[day] ? 'common.invalidDate' : 'common.required';
  if (!errors.startsOn && !errors.endsOn && v.endsOn < v.startsOn)
    errors.endsOn = 'marketing.spends.endsBeforeStart';
  const counted = (field: 'clicks' | 'impressions') => {
    const text = v[field].trim();
    if (!text) return null;
    const n = parseWhole(text);
    if (n === null || n < 0) errors[field] = 'common.invalidNumber';
    return n;
  };
  const clicks = counted('clicks');
  const impressions = counted('impressions');
  if (Object.keys(errors).length > 0 || !amount) return { body: null, errors };
  return {
    body: {
      channel: v.channel as CreateMarketingSpend['channel'],
      campaign: v.campaign || null,
      startsOn: v.startsOn,
      endsOn: v.endsOn,
      amount,
      clicks,
      impressions,
      note: v.note.trim() || null,
    },
    errors,
  };
}
