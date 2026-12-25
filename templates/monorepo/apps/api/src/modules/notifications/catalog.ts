import type { Channel } from '@rawasi/notify';
import type { Localized } from '@rawasi/shared';
// rawasi:feature billing|invoicing|follow-ups
import { TEMPLATES } from '../../notify/templates';
// rawasi:end billing|invoicing|follow-ups

/** A notification people may turn off, and on which channels. */
export interface NotificationChoice {
  key: string;
  label: Localized;
  channels: readonly Channel[];
}

/**
 * The notifications a person chooses to get, by channel (their account's «الإشعارات»). Every
 * other one (a reset code, an invitation) always goes out. A new optional notification adds its
 * template's key here.
 */
export const NOTIFICATION_CHOICES: readonly NotificationChoice[] = [
  // rawasi:feature billing
  {
    key: TEMPLATES.invoiceDue.key,
    label: { ar: 'فاتورة اشتراك بانتظار الدفع', en: 'A subscription invoice is due' },
    channels: ['email', 'in_app'],
  },
  // rawasi:end billing
  // rawasi:feature invoicing
  {
    key: TEMPLATES.zatcaRejected.key,
    label: { ar: 'رفضت زاتكا فاتورة أصدرتها', en: 'ZATCA rejected an invoice I issued' },
    channels: ['email', 'in_app'],
  },
  // rawasi:end invoicing
  // rawasi:feature follow-ups
  {
    key: TEMPLATES.followUpAssigned.key,
    label: { ar: 'أُسندت إليّ متابعة', en: 'I was given something to follow up' },
    channels: ['email', 'in_app'],
  },
  {
    key: TEMPLATES.followUpsDue.key,
    label: { ar: 'متابعاتي لليوم، كل صباح', en: 'My follow-ups for the day, every morning' },
    channels: ['email', 'in_app'],
  },
  // rawasi:end follow-ups
];

/** Whether a person may turn this notification off on this channel. */
export const isOptional = (key: string, channel: Channel): boolean =>
  NOTIFICATION_CHOICES.some((c) => c.key === key && c.channels.includes(channel));
