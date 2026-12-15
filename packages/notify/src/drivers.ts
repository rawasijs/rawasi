import { digitsOnly, post, type DriverHttp } from './http';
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
      });
      return { providerMessageId: info.messageId ?? null };
    } catch (e) {
      const code = (e as { responseCode?: number }).responseCode;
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
