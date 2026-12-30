import { isPrivateAddress } from '@rawasi/server';
import type { Env } from '../../../config/env';

/** The services set in the admin, or in the server's `.env` where the admin has set nothing. */
export const SERVICE_NAMES = [
  'email',
  'sms',
  // rawasi:feature billing
  'payments',
  // rawasi:end billing
] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

/** As the API's document names them: `payments` is there with the subscriptions. */
export const SERVICES_DOCUMENTED = ['email', 'sms', 'payments'] as const;

export const FIELD_KINDS = ['text', 'secret'] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

export interface ServiceField {
  key: string;
  /** The setting of the server it stands in for. */
  env: keyof Env;
  kind: FieldKind;
  required: boolean;
  /** Whether what was typed can be what it asks for. */
  fits?: (value: string) => boolean;
}

interface Service {
  /** The server's setting that names the provider. */
  driver:
    | 'EMAIL_DRIVER'
    // rawasi:feature billing
    | 'PAYMENT_DRIVER'
    // rawasi:end billing
    | 'SMS_DRIVER';
  providers: Record<string, readonly ServiceField[]>;
}

/** Turned off in the admin, whatever the server's settings say. */
export const OFF = 'none';

const MAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
/** `App <no-reply@example.com>`, or the address alone. */
const isSender = (v: string) => MAIL.test(/<([^<>]+)>$/.exec(v)?.[1] ?? v);
const MAIL_PORTS = ['25', '465', '587', '2525'];
/** A mail server on the open internet: one beside the app is set in the server's own `.env`. */
export const isMailHost = (host: string): boolean =>
  /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(host) &&
  host.includes('.') &&
  !/\.(local|internal|localhost)$/i.test(host) &&
  !(/^[\d.]+$/.test(host) && isPrivateAddress(host));

const text = (
  key: string,
  env: keyof Env,
  required = true,
  fits?: ServiceField['fits'],
): ServiceField => ({ key, env, kind: 'text', required, ...(fits ? { fits } : {}) });
const secret = (
  key: string,
  env: keyof Env,
  required = true,
  fits?: ServiceField['fits'],
): ServiceField => ({ ...text(key, env, required, fits), kind: 'secret' });

const from = text('from', 'EMAIL_FROM', true, isSender);
const smsKey = secret('apiKey', 'SMS_API_KEY');
const sender = text('sender', 'SMS_SENDER');
// rawasi:feature billing
const secretKey = secret('secretKey', 'PAYMENT_SECRET_KEY');
// rawasi:end billing

/** What each provider asks for: the admin's form is drawn from it. */
export const SERVICES: Record<ServiceName, Service> = {
  email: {
    driver: 'EMAIL_DRIVER',
    providers: {
      smtp: [
        text('host', 'SMTP_HOST', true, isMailHost),
        text('port', 'SMTP_PORT', true, (v) => MAIL_PORTS.includes(v)),
        text('user', 'SMTP_USER', false),
        secret('password', 'SMTP_PASS', false),
        from,
      ],
      resend: [secret('apiKey', 'RESEND_API_KEY'), from],
    },
  },
  sms: {
    driver: 'SMS_DRIVER',
    providers: {
      taqnyat: [smsKey, sender],
      unifonic: [smsKey, sender],
      '4jawaly': [smsKey, secret('apiSecret', 'SMS_API_SECRET'), sender],
      msegat: [text('username', 'SMS_USERNAME'), smsKey, sender],
    },
  },
  // rawasi:feature billing
  payments: {
    driver: 'PAYMENT_DRIVER',
    providers: {
      tap: [secretKey],
      paytabs: [
        text('profileId', 'PAYMENT_PROFILE_ID', true, (v) => /^\d+$/.test(v)),
        secret('serverKey', 'PAYMENT_SECRET_KEY'),
      ],
      moyasar: [secretKey, secret('webhookSecret', 'PAYMENT_WEBHOOK_SECRET', false)],
    },
  },
  // rawasi:end billing
};

/** Whether a service may be turned off: invitations and lost passwords always need email. */
export const mayBeOff = (service: ServiceName) => service !== 'email';

export type ServiceValues = Record<string, string>;

/** What is missing or cannot be what its field asks for. */
export function problemsOf(
  service: ServiceName,
  provider: string,
  values: ServiceValues,
): { field: string; message: string }[] {
  if (provider === OFF) return [];
  return (SERVICES[service].providers[provider] ?? []).flatMap((f) => {
    const value = values[f.key];
    if (!value) return f.required ? [{ field: f.key, message: 'This is needed' }] : [];
    const bad =
      value.length > 1000 || /[\r\n]/.test(value) || (f.fits !== undefined && !f.fits(value));
    return bad ? [{ field: f.key, message: 'This does not look right' }] : [];
  });
}

/** The server's settings with a service as the admin set it: nothing of its own is left in between. */
export function envWith(
  env: Env,
  service: ServiceName,
  provider: string,
  values: ServiceValues,
): Env {
  const { driver, providers } = SERVICES[service];
  const cleared = Object.fromEntries(
    Object.values(providers)
      .flat()
      .map((f) => [f.env, undefined]),
  );
  const set = Object.fromEntries(
    (providers[provider] ?? [])
      .filter((f) => values[f.key])
      .map((f) => [f.env, f.env === 'SMTP_PORT' ? Number(values[f.key]) : values[f.key]]),
  );
  return { ...env, ...cleared, ...set, [driver]: provider };
}

/** The provider the server's own `.env` names; null when it names none that really sends. */
export function serverProvider(env: Env, service: ServiceName): string | null {
  const named = env[SERVICES[service].driver];
  return named in SERVICES[service].providers ? named : null;
}
