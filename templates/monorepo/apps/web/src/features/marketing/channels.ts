import { CHANNEL_LABELS, MARKETING_CHANNELS } from '@rawasi/marketing';
import type { MarketingChannel } from '@starter/api-types';

/** What a channel is called: the package names each, in the files as in the screens. */
export const channelName = (channel: MarketingChannel) => CHANNEL_LABELS[channel].ar;

/** Every channel, as a dropdown or a filter offers it. */
export const CHANNEL_OPTIONS = MARKETING_CHANNELS.map((value) => ({
  value,
  label: channelName(value),
}));
