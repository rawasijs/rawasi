import type { Locale, Localized } from '@rawasi/shared';
import { cutText, localeDirection, pickLocalized } from '@rawasi/shared';
import { smsLength } from './sms';
import {
  maskRecipient,
  renderEmail,
  renderText,
  type EmailLayout,
  type NotificationTemplate,
  type TemplateVars,
} from './templates';
import {
  NotifyError,
  type Channel,
  type EmailAttachment,
  type EmailSender,
  type InAppStore,
  type PushSender,
  type SmsSender,
  type WhatsAppSender,
} from './types';

export interface Recipient {
  userId?: string;
  email?: string | null;
  /** E.164. */
  phone?: string | null;
  pushTokens?: string[];
  locale: Locale;
}

export interface DeliveryRecord {
  channel: Channel;
  templateKey: string;
  /** Masked: never a full address or number in the log. */
  recipient: string;
  provider: string;
  status: 'sent' | 'skipped' | 'failed';
  reason?: string;
  retriable?: boolean;
  providerMessageId?: string | null;
  at: Date;
  /** For an SMS: the messages it costs (`smsLength`), sent or refused for being too long. */
  segments?: number;
  /** What the notification was about (`NotifyInput.subject`), so that record's page can list it. */
  subjectType?: string;
  subjectId?: string;
}

/** Where each attempt is written (a `notification_log` table). */
export interface DeliveryLog {
  record(entry: DeliveryRecord): Promise<void>;
}

export interface NotifierOptions {
  templates: readonly NotificationTemplate[];
  email?: EmailSender;
  sms?: SmsSender;
  whatsapp?: WhatsAppSender;
  push?: PushSender;
  inApp?: InAppStore;
  layout: EmailLayout;
  log?: DeliveryLog;
  /**
   * Isolate each value put into a message when the message's direction would scramble it
   * («INV-2026-000001» or «+966…» in Arabic): FSI … PDI in text, `<bdi>` in HTML. Default true.
   */
  isolateValues?: boolean;
  /** Refuse an SMS longer than this many messages (`sms_too_long`): Arabic is 70 characters a message. */
  smsMaxSegments?: number;
  /** Whether this person wants this notification on this channel (their preferences). Default: yes. */
  allows?: (userId: string, templateKey: string, channel: Channel) => Promise<boolean> | boolean;
  now?: () => Date;
}

export interface NotifyInput {
  templateKey: string;
  recipient: Recipient;
  vars: TemplateVars;
  /** Limit to these channels (e.g. only `sms` for a sign-in code). Default: every channel the template has. */
  channels?: readonly Channel[];
  /** The record it is about (`{ type: 'booking', id }`): kept with every attempt in the log. */
  subject?: { type: string; id: string };
  /** Files sent with the email (other channels have none): a PDF invoice. */
  attachments?: readonly EmailAttachment[];
}

/**
 * Sends one notification on each channel its template has, the person has an address for, and
 * their preferences allow. A failure on one channel never stops the others and never throws:
 * the caller gets every outcome back, and the log gets every attempt with the address masked.
 */
export class Notifier {
  private readonly templates: ReadonlyMap<string, NotificationTemplate>;

  constructor(private readonly options: NotifierOptions) {
    this.templates = new Map(options.templates.map((t) => [t.key, t]));
  }

  async notify(input: NotifyInput): Promise<DeliveryRecord[]> {
    const template = this.templates.get(input.templateKey);
    if (!template) throw new Error(`Unknown notification template: ${input.templateKey}`);
    const { recipient: r, vars } = input;
    const wanted = (c: Channel) => !input.channels || input.channels.includes(c);
    const out: DeliveryRecord[] = [];

    const attempt = async (
      channel: Channel,
      provider: string | undefined,
      to: string | null | undefined,
      send: () => Promise<{ providerMessageId?: string | null }>,
      extra: Partial<DeliveryRecord> = {},
    ) => {
      if (!wanted(channel)) return;
      const base = {
        ...extra,
        channel,
        templateKey: template.key,
        recipient: to ? maskRecipient(to) : '-',
        provider: provider ?? '-',
        at: this.now(),
        ...(input.subject ? { subjectType: input.subject.type, subjectId: input.subject.id } : {}),
      };
      let record: DeliveryRecord;
      if (!provider) record = { ...base, status: 'skipped', reason: 'channel_not_configured' };
      else if (!to) record = { ...base, status: 'skipped', reason: 'no_address' };
      else if (
        r.userId &&
        this.options.allows &&
        !(await this.options.allows(r.userId, template.key, channel))
      ) {
        record = { ...base, status: 'skipped', reason: 'opted_out' };
      } else {
        try {
          const receipt = await send();
          record = {
            ...base,
            status: 'sent',
            providerMessageId: receipt.providerMessageId ?? null,
          };
        } catch (e) {
          // A provider's refusal says whether to retry; anything else (a missing template value) is a bug: no retry.
          record =
            e instanceof NotifyError
              ? { ...base, status: 'failed', reason: e.reason, retriable: e.retriable }
              : {
                  ...base,
                  status: 'failed',
                  reason: e instanceof Error ? cutText(e.message, 200) : 'unexpected error',
                  retriable: false,
                };
        }
      }
      out.push(record);
      await this.options.log?.record(record).catch(() => undefined);
    };

    const o = this.options;
    const dir = o.isolateValues === false ? undefined : localeDirection(r.locale);
    const text = (t: Localized) => renderText(pickLocalized(t, r.locale), vars, false, dir);
    if (template.email) {
      const t = template.email;
      await attempt('email', o.email?.provider, r.email, () =>
        o.email!.send({
          to: r.email!,
          ...renderEmail(t, vars, r.locale, o.layout, o.isolateValues !== false),
          ...(input.attachments?.length ? { attachments: [...input.attachments] } : {}),
        }),
      );
    }
    if (template.sms && wanted('sms')) {
      // Rendered first, to count its messages; a missing value is still recorded as a failure.
      let body: string | null = null;
      let failure: unknown = null;
      try {
        body = text(template.sms.body);
      } catch (e) {
        failure = e;
      }
      const segments = body === null ? undefined : smsLength(body).segments;
      await attempt(
        'sms',
        o.sms?.provider,
        r.phone,
        () => {
          if (body === null) throw failure;
          if (o.smsMaxSegments !== undefined && segments! > o.smsMaxSegments)
            throw new NotifyError(o.sms!.provider, 'sms_too_long', false);
          return o.sms!.send({ to: r.phone!, body });
        },
        segments === undefined ? {} : { segments },
      );
    }
    if (template.whatsapp) {
      const t = template.whatsapp;
      await attempt('whatsapp', o.whatsapp?.provider, r.phone, () =>
        o.whatsapp!.send({
          to: r.phone!,
          template: t.template,
          language: t.language[r.locale],
          params: t.params.map((name) => renderText(`{{${name}}}`, vars)),
        }),
      );
    }
    if (template.push) {
      const t = template.push;
      await attempt(
        'push',
        o.push?.provider,
        r.pushTokens?.length ? r.pushTokens.join(',') : null,
        () =>
          o.push!.send({
            tokens: r.pushTokens!,
            title: text(t.title),
            body: text(t.body),
          }),
      );
    }
    if (template.inApp) {
      const t = template.inApp;
      await attempt('in_app', o.inApp ? 'in_app' : undefined, r.userId, () =>
        o.inApp!.create({
          userId: r.userId!,
          templateKey: template.key,
          title: text(t.title),
          body: text(t.body),
          ...(t.link ? { link: renderText(t.link, vars) } : {}),
        }),
      );
    }
    return out;
  }

  private now(): Date {
    return (this.options.now ?? (() => new Date()))();
  }
}
