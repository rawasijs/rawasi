import { digitsOnly, post, request, type DriverHttp, type DriverResponse } from './http';
import {
  NotifyError,
  type EmailMessage,
  type EmailSender,
  type PushMessage,
  type PushSender,
  type SendReceipt,
  type SmsMessage,
  type SmsSender,
  type WhatsAppSender,
  type WhatsAppTemplateMessage,
} from './types';

const str = (v: unknown): string | null =>
  typeof v === 'string' || typeof v === 'number'
    ? String(v)
    : v === undefined || v === null
      ? null
      : JSON.stringify(v);

/** Unifonic: AppSid + registered SenderID, form body; answers 200 with `success: false` on refusal. */
export class UnifonicSms implements SmsSender {
  readonly provider = 'unifonic';
  constructor(
    private readonly config: { appSid: string; senderId: string; url?: string },
    private readonly http: DriverHttp = {},
  ) {}
  async send(m: SmsMessage): Promise<SendReceipt> {
    const { json } = await post(
      this.provider,
      this.config.url ?? 'https://el.cloud.unifonic.com/rest/SMS/messages',
      {
        headers: { 'content-type': 'application/x-www-form-urlencoded; charset=utf-8' },
        body: new URLSearchParams({
          AppSid: this.config.appSid,
          SenderID: this.config.senderId,
          Recipient: digitsOnly(m.to, this.provider),
          Body: m.body.normalize('NFC'),
          responseType: 'JSON',
        }).toString(),
      },
      this.http,
    );
    const a = (json ?? {}) as {
      success?: boolean | string;
      errorCode?: string;
      data?: { MessageID?: unknown; Status?: string };
    };
    const ok =
      (a.success === true || a.success === 'true') &&
      a.data?.Status !== 'Rejected' &&
      a.data?.Status !== 'Failed';
    if (!ok)
      throw new NotifyError(
        this.provider,
        `refused (${a.errorCode ?? a.data?.Status ?? 'no reason'})`,
        false,
      );
    return { providerMessageId: str(a.data?.MessageID) };
  }
}

/** Taqnyat: bearer token, JSON `{ recipients, body, sender }`. */
export class TaqnyatSms implements SmsSender {
  readonly provider = 'taqnyat';
  constructor(
    private readonly config: { token: string; sender: string; url?: string },
    private readonly http: DriverHttp = {},
  ) {}
  async send(m: SmsMessage): Promise<SendReceipt> {
    const { json } = await post(
      this.provider,
      this.config.url ?? 'https://api.taqnyat.sa/v1/messages',
      {
        headers: {
          authorization: `Bearer ${this.config.token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          recipients: [digitsOnly(m.to, this.provider)],
          body: m.body,
          sender: this.config.sender,
        }),
      },
      this.http,
    );
    return { providerMessageId: str((json as { messageId?: unknown } | null)?.messageId) };
  }
}

/** Msegat: account name and key in the JSON body; `code: "1"` means sent. */
export class MsegatSms implements SmsSender {
  readonly provider = 'msegat';
  constructor(
    private readonly config: { userName: string; apiKey: string; sender: string; url?: string },
    private readonly http: DriverHttp = {},
  ) {}
  async send(m: SmsMessage): Promise<SendReceipt> {
    const { json } = await post(
      this.provider,
      this.config.url ?? 'https://www.msegat.com/gw/sendsms.php',
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          userName: this.config.userName,
          apiKey: this.config.apiKey,
          numbers: digitsOnly(m.to, this.provider),
          userSender: this.config.sender,
          msg: m.body,
          msgEncoding: 'UTF8',
        }),
      },
      this.http,
    );
    const code = str((json as { code?: unknown } | null)?.code);
    if (code !== '1')
      throw new NotifyError(this.provider, `refused (code ${code ?? 'none'})`, false);
    return {};
  }
}

/** What 4Jawaly answers. Its documented examples are loose, so every part is optional. */
interface FourJawalyAnswer {
  code?: number | string;
  message?: string | { job_id?: unknown } | null;
  job_id?: unknown;
  messages?: { job_id?: unknown; message?: { job_id?: unknown } }[] | null;
  inserted_numbers?: number;
  error_numbers?: { number?: string; error?: string }[] | null;
}

interface FourJawalySender {
  sender_name?: unknown;
  status?: unknown;
}

/**
 * 4Jawaly: the account's API key and secret as Basic auth, JSON
 * `{ messages: [{ text, numbers, sender }] }`. A refused number comes back with HTTP 200, in
 * `error_numbers`, and 4Jawaly's own words go into the error ("Number does not match the provided
 * country.").
 */
export class FourJawalySms implements SmsSender {
  readonly provider = '4jawaly';
  constructor(
    private readonly config: { apiKey: string; apiSecret: string; sender: string; apiUrl?: string },
    private readonly http: DriverHttp = {},
  ) {}

  private get base(): string {
    return (this.config.apiUrl ?? 'https://api-sms.4jawaly.com/api/v1/account/area').replace(
      /\/$/,
      '',
    );
  }

  async send(m: SmsMessage): Promise<SendReceipt> {
    const to = digitsOnly(m.to, this.provider);
    const res = await this.call('POST', '/sms/send', {
      messages: [{ text: m.body.normalize('NFC'), numbers: [to], sender: this.config.sender }],
    });
    const a = this.answer(res);
    const refused = (a.error_numbers ?? []).find(
      (e) => !e.number || e.number.replace(/^\+/, '') === to,
    );
    const code = Number(a.code ?? res.status);
    if (!res.ok || code !== 200 || refused || a.inserted_numbers === 0) {
      const words = refused?.error ?? (typeof a.message === 'string' ? a.message : '');
      throw new NotifyError(
        this.provider,
        `refused (${code === 200 ? 'number' : `code ${code}`}): ${words || 'no reason given'}`,
        res.status === 429 || res.status >= 500,
      );
    }
    const id =
      a.job_id ??
      (typeof a.message === 'object' ? a.message?.job_id : undefined) ??
      a.messages?.[0]?.job_id ??
      a.messages?.[0]?.message?.job_id;
    return { providerMessageId: str(id) };
  }

  /**
   * A settings page's "test the connection": reads the account's sender names, which proves the
   * key pair and that the sender is approved and active, without sending (or paying for) a message.
   */
  async checkSender(): Promise<void> {
    let res = await this.call('POST', '/senders', {});
    // Should the senders list answer only to GET, ask that way rather than call the keys wrong.
    if (res.status === 405) res = await this.call('GET', '/senders');
    const a = this.answer(res);
    const code = Number(a.code ?? res.status);
    if (!res.ok || code !== 200) {
      throw new NotifyError(
        this.provider,
        `refused (code ${code}): ${(typeof a.message === 'string' ? a.message : '') || 'no reason given'}`,
        res.status === 429 || res.status >= 500,
      );
    }
    const senders = sendersIn(a);
    // The keys work, but no list it could read: say nothing rather than guess at the sender.
    if (senders.length === 0) return;
    const wanted = this.config.sender.trim().toLowerCase();
    const found = senders.find((s) => String(s.sender_name).trim().toLowerCase() === wanted);
    if (!found) {
      const names = senders.map((s) => String(s.sender_name)).join(', ');
      throw new NotifyError(
        this.provider,
        `the keys work, but "${this.config.sender}" is not a sender name on this account (it has: ${names})`,
        false,
      );
    }
    if (found.status !== undefined && Number(found.status) !== 1) {
      throw new NotifyError(
        this.provider,
        `the keys work, but the sender name "${this.config.sender}" is not active yet`,
        false,
      );
    }
  }

  private call(method: 'GET' | 'POST', path: string, payload?: unknown): Promise<DriverResponse> {
    return request(
      this.provider,
      `${this.base}${path}`,
      {
        method,
        headers: {
          // In a header, never in a URL a proxy or a log would keep.
          authorization: `Basic ${Buffer.from(`${this.config.apiKey}:${this.config.apiSecret}`).toString('base64')}`,
          'content-type': 'application/json',
          // 4Jawaly refuses a request without one; a generic name that says nothing about the sender.
          'user-agent': 'rawasi-notify',
        },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      },
      this.http,
    );
  }

  private answer(res: DriverResponse): FourJawalyAnswer {
    if (typeof res.json !== 'object' || res.json === null) {
      throw new NotifyError(
        this.provider,
        `HTTP ${res.status} without a JSON body`,
        res.status === 429 || res.status >= 500,
      );
    }
    return res.json;
  }
}

/** Every object that names a sender, wherever the answer nests its list (`items.data`, `data`). */
function sendersIn(value: unknown, depth = 0): FourJawalySender[] {
  if (depth > 4 || typeof value !== 'object' || value === null) return [];
  if (Array.isArray(value)) return value.flatMap((v) => sendersIn(v, depth + 1));
  if ('sender_name' in value) return [value];
  return Object.values(value).flatMap((v) => sendersIn(v, depth + 1));
}

/** WhatsApp Cloud API: an approved template to one number. */
export class WhatsAppCloud implements WhatsAppSender {
  readonly provider = 'whatsapp-cloud';
  constructor(
    private readonly config: {
      phoneNumberId: string;
      accessToken: string;
      apiVersion: string;
      apiUrl?: string;
    },
    private readonly http: DriverHttp = {},
  ) {}
  async send(m: WhatsAppTemplateMessage): Promise<SendReceipt> {
    const base = (this.config.apiUrl ?? 'https://graph.facebook.com').replace(/\/$/, '');
    const { json } = await post(
      this.provider,
      `${base}/${this.config.apiVersion}/${encodeURIComponent(this.config.phoneNumberId)}/messages`,
      {
        headers: {
          authorization: `Bearer ${this.config.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: digitsOnly(m.to, this.provider),
          type: 'template',
          template: {
            name: m.template,
            language: { code: m.language },
            ...(m.params.length
              ? {
                  components: [
                    { type: 'body', parameters: m.params.map((text) => ({ type: 'text', text })) },
                  ],
                }
              : {}),
          },
        }),
      },
      this.http,
    );
    return {
      providerMessageId: str((json as { messages?: { id?: unknown }[] } | null)?.messages?.[0]?.id),
    };
  }
}

/** Resend's email API. */
export class ResendEmail implements EmailSender {
  readonly provider = 'resend';
  constructor(
    private readonly config: { apiKey: string; from: string; url?: string },
    private readonly http: DriverHttp = {},
  ) {}
  async send(m: EmailMessage): Promise<SendReceipt> {
    const { json } = await post(
      this.provider,
      this.config.url ?? 'https://api.resend.com/emails',
      {
        headers: {
          authorization: `Bearer ${this.config.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from: this.config.from,
          to: [m.to],
          subject: m.subject,
          html: m.html,
          text: m.text,
          ...(m.replyTo ? { reply_to: m.replyTo } : {}),
          ...(m.attachments?.length
            ? {
                attachments: m.attachments.map((a) => ({
                  filename: a.filename,
                  content: Buffer.from(a.content).toString('base64'),
                  content_type: a.contentType,
                })),
              }
            : {}),
        }),
      },
      this.http,
    );
    return { providerMessageId: str((json as { id?: unknown } | null)?.id) };
  }
}

/** Any SMTP server through nodemailer (an optional peer dependency). */
export class SmtpEmail implements EmailSender {
  readonly provider = 'smtp';
  private transport: Promise<{ sendMail: (m: object) => Promise<{ messageId?: string }> }> | null =
    null;
  constructor(
    private readonly config: {
      host: string;
      port: number;
      secure?: boolean;
      user?: string;
      pass?: string;
      from: string;
    },
  ) {}
  private getTransport() {
    this.transport ??= import('nodemailer').then((nm) =>
      nm.createTransport({
        host: this.config.host,
        port: this.config.port,
        secure: this.config.secure ?? this.config.port === 465,
        ...(this.config.user ? { auth: { user: this.config.user, pass: this.config.pass } } : {}),
      }),
    );
    return this.transport;
  }
  async send(m: EmailMessage): Promise<SendReceipt> {
    try {
      const info = await (
        await this.getTransport()
      ).sendMail({
        from: this.config.from,
        to: m.to,
        subject: m.subject,
        html: m.html,
        text: m.text,
        ...(m.replyTo ? { replyTo: m.replyTo } : {}),
        ...(m.attachments?.length
          ? {
              attachments: m.attachments.map((a) => ({
                filename: a.filename,
                content: Buffer.from(a.content),
                contentType: a.contentType,
              })),
            }
          : {}),
      });
      return { providerMessageId: info.messageId ?? null };
    } catch (e) {
      const { responseCode: code, code: reason } = e as { responseCode?: number; code?: string };
      // An address nodemailer itself refuses (from v11 on) never left: the same again next time.
      if (!code && reason === 'EENVELOPE') {
        throw new NotifyError(this.provider, 'invalid address', false);
      }
      // SMTP 4xx is temporary, 5xx permanent; no answer at all is worth another try.
      throw new NotifyError(
        this.provider,
        code ? `SMTP ${code}` : 'unreachable',
        !code || (code >= 400 && code < 500),
      );
    }
  }
}

/** Expo push (React Native apps): tickets per token; a ticket error fails the send. */
export class ExpoPush implements PushSender {
  readonly provider = 'expo';
  constructor(
    private readonly config: { accessToken?: string; url?: string } = {},
    private readonly http: DriverHttp = {},
  ) {}
  async send(m: PushMessage): Promise<SendReceipt> {
    const { json } = await post(
      this.provider,
      this.config.url ?? 'https://exp.host/--/api/v2/push/send',
      {
        headers: {
          'content-type': 'application/json',
          ...(this.config.accessToken
            ? { authorization: `Bearer ${this.config.accessToken}` }
            : {}),
        },
        body: JSON.stringify(
          m.tokens.map((to) => ({
            to,
            title: m.title,
            body: m.body,
            data: m.data ?? {},
            sound: 'default',
          })),
        ),
      },
      this.http,
    );
    const tickets =
      (json as { data?: { status?: string; id?: string; details?: { error?: string } }[] } | null)
        ?.data ?? [];
    const failed = tickets.find((t) => t.status === 'error');
    if (failed)
      throw new NotifyError(this.provider, failed.details?.error ?? 'ticket error', false);
    return { providerMessageId: tickets[0]?.id ?? null };
  }
}

/** Development and tests: records what would have been sent, never sends. Never use in production. */
export class LogSender implements EmailSender, SmsSender, WhatsAppSender, PushSender {
  readonly provider = 'log';
  readonly sent: unknown[] = [];
  send(
    message: EmailMessage | SmsMessage | WhatsAppTemplateMessage | PushMessage,
  ): Promise<SendReceipt> {
    this.sent.push(message);
    return Promise.resolve({ providerMessageId: `log-${this.sent.length}` });
  }
}
