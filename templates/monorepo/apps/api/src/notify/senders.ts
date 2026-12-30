import { Logger } from '@nestjs/common';
import {
  FourJawalySms,
  LogSender,
  MsegatSms,
  NotifyError,
  ResendEmail,
  SmtpEmail,
  TaqnyatSms,
  UnifonicSms,
  type EmailMessage,
  type EmailSender,
  type SendReceipt,
  type SmsMessage,
  type SmsSender,
} from '@rawasi/notify';
import type { Env } from '../config/env';
// rawasi:feature accounts
import type { IntegrationSettings } from '../modules/integrations/integration-settings';
// rawasi:end accounts

/**
 * Development without a mail catcher (`EMAIL_DRIVER=console`, `SMS_DRIVER=console`): each message
 * printed in the API's terminal, with the link or the code in it. Refused in production (loadEnv).
 */
export class ConsoleSender implements EmailSender, SmsSender {
  readonly provider = 'console';
  private readonly logger = new Logger('Messages');
  private count = 0;

  send(message: EmailMessage | SmsMessage): Promise<SendReceipt> {
    this.count += 1;
    this.logger.log(
      'subject' in message
        ? `Email to ${message.to}: ${message.subject}\n${message.text}`
        : `SMS to ${message.to}: ${message.body}`,
    );
    return Promise.resolve({ providerMessageId: `console-${this.count}` });
  }
}

/** No provider is set: each message is logged as not sent, never as gone out. */
export class NoSender implements EmailSender, SmsSender {
  readonly provider = 'none';

  send(): Promise<SendReceipt> {
    return Promise.reject(new NotifyError(this.provider, 'not set up', false));
  }
}

// rawasi:feature accounts

/** Email through the provider set in the admin; the server's own (`EMAIL_DRIVER`) without one. */
export class ChosenEmail implements EmailSender {
  constructor(
    private readonly settings: IntegrationSettings,
    private readonly server: EmailSender,
  ) {}

  get provider(): string {
    return this.settings.nameOf('email') ?? this.server.provider;
  }

  async send(message: EmailMessage): Promise<SendReceipt> {
    const env = await this.settings.chosen('email');
    return (env ? emailSender(env) : this.server).send(message);
  }
}

/** Text messages through the provider set in the admin; the server's own without one. */
export class ChosenSms implements SmsSender {
  constructor(
    private readonly settings: IntegrationSettings,
    private readonly server: SmsSender,
  ) {}

  get provider(): string {
    return this.settings.nameOf('sms') ?? this.server.provider;
  }

  async send(message: SmsMessage): Promise<SendReceipt> {
    const env = await this.settings.chosen('sms');
    return (env ? smsSender(env) : this.server).send(message);
  }
}

// rawasi:end accounts

/** The email provider `EMAIL_DRIVER` names (validated at start, so its settings are there). */
export function emailSender(env: Env): EmailSender {
  switch (env.EMAIL_DRIVER) {
    case 'smtp':
      return new SmtpEmail({
        host: env.SMTP_HOST!,
        port: env.SMTP_PORT,
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
        from: env.EMAIL_FROM!,
      });
    case 'resend':
      return new ResendEmail({ apiKey: env.RESEND_API_KEY!, from: env.EMAIL_FROM! });
    case 'none':
      return new NoSender();
    case 'console':
      return new ConsoleSender();
    case 'log':
      return new LogSender();
  }
}

/** The SMS provider `SMS_DRIVER` names. */
export function smsSender(env: Env): SmsSender {
  const sender = env.SMS_SENDER!;
  const key = env.SMS_API_KEY!;
  switch (env.SMS_DRIVER) {
    case 'unifonic':
      return new UnifonicSms({ appSid: key, senderId: sender });
    case '4jawaly':
      return new FourJawalySms({ apiKey: key, apiSecret: env.SMS_API_SECRET!, sender });
    case 'taqnyat':
      return new TaqnyatSms({ token: key, sender });
    case 'msegat':
      return new MsegatSms({ userName: env.SMS_USERNAME!, apiKey: key, sender });
    case 'none':
      return new NoSender();
    case 'console':
      return new ConsoleSender();
    case 'log':
      return new LogSender();
  }
}
