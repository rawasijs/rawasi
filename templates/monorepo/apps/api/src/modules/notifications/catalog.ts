import type { Channel } from '@rawasi/notify';
import type { Localized } from '@rawasi/shared';
import { PERMISSIONS } from '../../common/permissions';
import { TEMPLATES } from '../../notify/templates';

/** A notification people may turn off, and on which channels. */
export interface NotificationChoice {
  key: string;
  label: Localized;
  channels: readonly Channel[];
  /** The key without which nobody is sent it: the choice is not offered to them either. */
  permission?: string;
}

/**
 * The notifications a person chooses to get, by channel (their account's «الإشعارات»). Every
 * other one (a reset code, an invitation) always goes out. A new optional notification adds its
 * template's key here.
 */
export const NOTIFICATION_CHOICES: readonly NotificationChoice[] = [
  {
    key: TEMPLATES.problemFound.key,
    label: { ar: 'عطل في التطبيق', en: 'Something broke in the app' },
    channels: ['email', 'in_app'],
    permission: PERMISSIONS.problems.view,
  },
  {
    key: TEMPLATES.problemsFound.key,
    label: { ar: 'عدة أعطال معًا', en: 'Several problems at once' },
    channels: ['email', 'in_app'],
    permission: PERMISSIONS.problems.view,
  },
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
  // rawasi:feature payment-links
  {
    key: TEMPLATES.paymentLinkPaid.key,
    label: { ar: 'دُفع رابط أنشأته', en: 'A payment link I made was paid' },
    channels: ['email', 'in_app'],
  },
  // rawasi:end payment-links
  // rawasi:feature webhooks
  {
    key: TEMPLATES.webhookPaused.key,
    label: {
      ar: 'توقف نظام آخر عن استقبال الإشعارات',
      en: 'Another system stopped taking webhooks',
    },
    channels: ['email', 'in_app'],
  },
  // rawasi:end webhooks
  // rawasi:feature approvals
  {
    key: TEMPLATES.approvalTurn.key,
    label: { ar: 'طلب ينتظر موافقتي', en: 'A request waits for my approval' },
    channels: ['email', 'in_app'],
  },
  {
    key: TEMPLATES.approvalClosed.key,
    label: { ar: 'قُبل طلبي أو رُفض', en: 'My request was approved or refused' },
    channels: ['email', 'in_app'],
  },
  {
    key: TEMPLATES.approvalsWaiting.key,
    label: { ar: 'ما ينتظر موافقتي، كل صباح', en: 'What waits for my approval, every morning' },
    channels: ['email', 'in_app'],
  },
  // rawasi:end approvals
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
  // rawasi:feature articles
  {
    key: TEMPLATES.articleWaiting.key,
    label: { ar: 'مقالة كُتبت وتنتظر موافقتي', en: 'An article waits for my approval' },
    channels: ['email', 'in_app'],
    permission: PERMISSIONS.cmsArticles.view,
  },
  {
    key: TEMPLATES.articlesStopped.key,
    label: { ar: 'لم تُكتب مقالة اليوم', en: 'The day’s article was not written' },
    channels: ['email', 'in_app'],
    permission: PERMISSIONS.cmsArticles.view,
  },
  // rawasi:end articles
];

/** Whether a person may turn this notification off on this channel. */
export const isOptional = (key: string, channel: Channel): boolean =>
  NOTIFICATION_CHOICES.some((c) => c.key === key && c.channels.includes(channel));
