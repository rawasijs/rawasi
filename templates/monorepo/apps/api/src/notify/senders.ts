import {
  FourJawalySms,
  LogSender,
  MsegatSms,
  ResendEmail,
  SmtpEmail,
  TaqnyatSms,
  UnifonicSms,
  type EmailSender,
  type SmsSender,
} from '@rawasi/notify';
import type { Env } from '../config/env';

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
    case 'log':
      return new LogSender();
  }
}
