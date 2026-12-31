import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsIP,
  IsOptional,
  IsString,
  // rawasi:feature accounts
  IsUrl,
  Matches,
  // rawasi:end accounts
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { createEnvValidator } from '@rawasi/nest-common';

const list = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : value;

/** Every setting, checked at start: the app refuses to boot on a missing or bad value. */
export class Env {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT = 3000;

  /** The address to listen on: every one, or 127.0.0.1 behind a proxy on the same server. */
  @IsOptional()
  @IsIP()
  HOST?: string;

  @IsString()
  DATABASE_URL: string;
  // rawasi:feature accounts

  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  ACCESS_TOKEN_MINUTES = 15;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  REFRESH_TOKEN_DAYS = 7;
  // rawasi:end accounts

  // rawasi:feature accounts
  /** Where the backup service says how it is doing (deploy/): the staff are told when it stops. */
  @IsOptional()
  @IsString()
  BACKUP_STATUS_FILE?: string;

  // rawasi:end accounts
  @IsOptional()
  @Transform(list)
  @IsString({ each: true })
  CORS_ORIGINS: string[] = [];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  TRUST_PROXY_HOPS?: number;

  /**
   * The requests one address may make a minute, on any route that has no limit of its own. The
   * people of one office often share an address.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  RATE_LIMIT = 300;

  /** `bullmq` (Redis) wherever the app runs for real; `inline` runs jobs in process, without Redis. */
  @IsIn(['bullmq', 'inline'])
  JOBS_DRIVER: 'bullmq' | 'inline' = 'inline';

  /** Required with JOBS_DRIVER=bullmq: redis://[:password@]host:6379[/db] */
  @IsOptional()
  @IsString()
  REDIS_URL?: string;

  /** What emails call the app (their header, the authenticator app's entry). */
  @IsString()
  @MinLength(1)
  APP_NAME = 'التطبيق';
  // rawasi:feature accounts

  /** The web app's address: links in emails (an invitation) open there. */
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  APP_URL = 'http://localhost:5173';

  /**
   * Keys that seal secrets kept in the database (authenticator secrets): `id:base64` of 32 random
   * bytes, comma-separated, the first one sealing new values. To rotate, put a new key first and
   * keep the old one after it.
   */
  @Matches(/^[A-Za-z0-9_-]+:[A-Za-z0-9+/]{43}=(,[A-Za-z0-9_-]+:[A-Za-z0-9+/]{43}=)*$/, {
    message: 'ENCRYPTION_KEYS must be id:base64 (32 bytes), comma-separated',
  })
  ENCRYPTION_KEYS: string;

  /** `open`: anyone may sign up (their account). `closed`: the app's staff add the accounts. */
  @IsIn(['open', 'closed'])
  SIGN_UP: 'open' | 'closed' = 'closed';
  // rawasi:end accounts
  // rawasi:feature organizations
  // With organizations, signing up makes the account and its organization, and a signed-in person
  // may make another organization; closed, the staff add organizations and people join by
  // invitation (one company's own app, or customers taken on by hand).
  // rawasi:end organizations

  /**
   * `smtp` or `resend` wherever people get emails; `console` prints each one in the API's terminal
   * (development without a mail catcher); `log` keeps them in memory (tests); `none` until it is set
   * in the admin.
   */
  @IsIn(['smtp', 'resend', 'none', 'console', 'log'])
  EMAIL_DRIVER: 'smtp' | 'resend' | 'none' | 'console' | 'log' = 'log';

  /** The sender: `App <no-reply@example.com>`. */
  @ValidateIf((e: Env) => e.EMAIL_DRIVER === 'smtp' || e.EMAIL_DRIVER === 'resend')
  @IsString()
  @MinLength(3)
  EMAIL_FROM?: string;

  @ValidateIf((e: Env) => e.EMAIL_DRIVER === 'smtp')
  @IsString()
  @MinLength(1)
  SMTP_HOST?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65_535)
  SMTP_PORT = 587;

  @IsOptional()
  @IsString()
  SMTP_USER?: string;

  @IsOptional()
  @IsString()
  SMTP_PASS?: string;

  @ValidateIf((e: Env) => e.EMAIL_DRIVER === 'resend')
  @IsString()
  @MinLength(1)
  RESEND_API_KEY?: string;

  /**
   * Where text messages go out (a reset code by SMS); `console` prints each one in the API's
   * terminal (development); `log` keeps them in memory (tests); `none` until it is set in the admin.
   */
  @IsIn(['unifonic', '4jawaly', 'taqnyat', 'msegat', 'none', 'console', 'log'])
  SMS_DRIVER: 'unifonic' | '4jawaly' | 'taqnyat' | 'msegat' | 'none' | 'console' | 'log' = 'log';

  /** The approved sender name. */
  @ValidateIf((e: Env) => !['none', 'log', 'console'].includes(e.SMS_DRIVER))
  @IsString()
  @MinLength(1)
  SMS_SENDER?: string;

  /** Unifonic's AppSid, Taqnyat's token, Msegat's or 4Jawaly's API key. */
  @ValidateIf((e: Env) => !['none', 'log', 'console'].includes(e.SMS_DRIVER))
  @IsString()
  @MinLength(1)
  SMS_API_KEY?: string;

  /** 4Jawaly's API secret. */
  @ValidateIf((e: Env) => e.SMS_DRIVER === '4jawaly')
  @IsString()
  @MinLength(1)
  SMS_API_SECRET?: string;

  /** Msegat's user name. */
  @ValidateIf((e: Env) => e.SMS_DRIVER === 'msegat')
  @IsString()
  @MinLength(1)
  SMS_USERNAME?: string;

  /**
   * The most messages one SMS may cost: an Arabic one is 70 characters a message, 67 a part after
   * that. A longer one is refused (`sms_too_long` in the log). Unset: no limit.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  SMS_MAX_SEGMENTS?: number;
  // rawasi:feature billing

  /**
   * The gateway subscriptions are paid through. Tap and PayTabs keep the card on their page, so
   * renewals are charged to it; with Moyasar each renewal is paid by link. `none` takes no
   * payments (a plan with trial days still starts).
   */
  @IsIn(['none', 'moyasar', 'tap', 'paytabs'])
  PAYMENT_DRIVER: 'none' | 'moyasar' | 'tap' | 'paytabs' = 'none';

  /** Moyasar's or Tap's secret key (`sk_test_…`, `sk_live_…`); PayTabs' server key. */
  @ValidateIf((e: Env) => e.PAYMENT_DRIVER !== 'none')
  @IsString()
  @MinLength(1)
  PAYMENT_SECRET_KEY?: string;

  /** Moyasar: the webhooks' secret token, as set in its dashboard (without it none is believed). */
  @IsOptional()
  @IsString()
  @MinLength(1)
  PAYMENT_WEBHOOK_SECRET?: string;

  /** PayTabs: the profile id. */
  @ValidateIf((e: Env) => e.PAYMENT_DRIVER === 'paytabs')
  @IsString()
  @MinLength(1)
  PAYMENT_PROFILE_ID?: string;
  // rawasi:end billing
  // rawasi:feature billing|connections|payment-links

  /**
   * This API's public address.
   * rawasi:feature billing
   * Tap and PayTabs send their webhooks to `/api/v1/subscriptions/webhook` there.
   * rawasi:end billing
   * rawasi:feature payment-links
   * The payment links' gateways send theirs to `/api/v1/payment-links/webhook/…`.
   * rawasi:end payment-links
   * rawasi:feature connections
   * Outside programs (Claude, ChatGPT…) connect to it; unset, to the web app's domain, which sends
   * `/api` here.
   * rawasi:end connections
   */
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  API_URL?: string;
  // rawasi:end billing|connections|payment-links
  // rawasi:feature cms

  /** The public site's address (apps/site): previews and "view on the site" links open there. */
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  SITE_URL = 'http://localhost:5174';

  /**
   * The key the site's server and this API share. The site makes its visitors' calls, so all of
   * them come from its own address: with the key it says whose each one is, and a limit is each
   * visitor's, not the whole site's. The same value goes in the site's settings.
   */
  @IsOptional()
  @IsString()
  @MinLength(32)
  SITE_API_KEY?: string;

  /**
   * Where the media library's files are read from: this API's own `/site/media` route (the
   * default), or a CDN in front of the bucket. Every image address the API gives starts with it.
   */
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  MEDIA_BASE_URL = 'http://localhost:3000/api/v1/site/media';
  // rawasi:end cms
  // rawasi:feature cms|attachments

  /** The largest upload (the media library, attachments), in megabytes. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  MEDIA_MAX_MB = 10;
  // rawasi:feature cms

  /** The largest film of the site's sections, in megabytes: a short, muted MP4 or WebM. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  FILM_MAX_MB = 50;
  // rawasi:end cms

  /**
   * Where uploaded files are kept: `local` (a folder: development, or one server with a volume),
   * `s3` (any S3-compatible bucket: AWS, Cloudflare R2, MinIO…), `memory` (tests only).
   */
  @IsIn(['local', 's3', 'memory'])
  STORAGE_DRIVER: 'local' | 's3' | 'memory' = 'local';

  /** The folder for `local`, relative to where the API runs. */
  @IsString()
  @MinLength(1)
  STORAGE_DIR = 'storage';

  @ValidateIf((e: Env) => e.STORAGE_DRIVER === 's3')
  @IsString()
  @MinLength(1)
  S3_BUCKET?: string;

  @IsOptional()
  @IsString()
  S3_REGION?: string;

  /** For a bucket that is not on AWS (R2, MinIO): its address. */
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  S3_ENDPOINT?: string;

  @IsOptional()
  @IsString()
  S3_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  S3_SECRET_ACCESS_KEY?: string;

  /** A folder inside the bucket, so several apps can share it. */
  @IsOptional()
  @IsString()
  S3_PREFIX?: string;
  // rawasi:end cms|attachments
  // rawasi:feature spreadsheets

  /** The largest CSV or Excel file to import, in megabytes. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  IMPORT_MAX_MB = 200;

  /** The most rows one import takes; the default is all an Excel sheet holds. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5_000_000)
  IMPORT_MAX_ROWS = 1_048_575;
  // rawasi:end spreadsheets
  // rawasi:feature notifications

  /**
   * Expo's access token for push notifications, when the Expo project asks for one (its push
   * security setting).
   */
  @IsOptional()
  @IsString()
  EXPO_ACCESS_TOKEN?: string;

  /** `expo` sends the phones' pushes; `log` keeps them in memory (tests). */
  @IsIn(['expo', 'log'])
  PUSH_DRIVER: 'expo' | 'log' = 'expo';
  // rawasi:end notifications
  // rawasi:feature invoicing

  /**
   * Chromium for the invoices' PDF (`/usr/bin/chromium-browser` in the API's image). Without it,
   * invoices still print from the web app, and their emails go without the PDF.
   */
  @IsOptional()
  @IsString()
  PDF_CHROMIUM_PATH?: string;
  // rawasi:end invoicing
  // rawasi:feature assistant|visitor-chat|articles

  /**
   * The AI model until one is chosen in the admin («نموذج الذكاء الاصطناعي»): `anthropic` (Claude),
   * `openai` (any OpenAI-compatible API: OpenAI, Gemini, DeepSeek, OpenRouter, a local Ollama with
   * AI_BASE_URL), or `none`.
   */
  @IsIn(['none', 'anthropic', 'openai'])
  AI_PROVIDER: 'none' | 'anthropic' | 'openai' = 'none';

  @ValidateIf((e: Env) => e.AI_PROVIDER !== 'none')
  @IsString()
  @MinLength(1)
  AI_API_KEY?: string;

  /** The model's id at the provider. */
  @IsString()
  @MinLength(1)
  AI_MODEL = 'claude-opus-5-5';

  /** The provider's address, when it is not the usual one (required for `openai`: `…/v1`). */
  @ValidateIf((e: Env) => e.AI_PROVIDER === 'openai')
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  AI_BASE_URL?: string;
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature assistant

  /** The most tokens (in and out) one organization's assistant spends a month; 0 for no limit. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  AI_MONTHLY_TOKENS = 2_000_000;
  // rawasi:end assistant
  // rawasi:feature whatsapp

  /**
   * The Meta app's secret: every WhatsApp webhook is checked against it. Unset, the webhook refuses
   * everything (an organization can still connect its number, and nothing arrives).
   */
  @IsOptional()
  @IsString()
  @MinLength(1)
  WHATSAPP_APP_SECRET?: string;

  /** The token typed in the Meta app's webhook settings (Meta's subscription check). */
  @IsOptional()
  @IsString()
  @MinLength(8)
  WHATSAPP_VERIFY_TOKEN?: string;

  /** The Graph API version the numbers are called with. */
  @Matches(/^v\d+\.\d+$/)
  WHATSAPP_API_VERSION = 'v21.0';
  // rawasi:end whatsapp
}

/** The validated settings, injected where needed (never `process.env` in a feature file). */
export const ENV = Symbol('ENV');

/**
 * The validated settings.
 * rawasi:feature accounts
 * In production, values that would quietly break the account pages are refused too: emails kept
 * in memory (`EMAIL_DRIVER=log`) or printed, codes printed (`SMS_DRIVER=console`), links pointing
 * at `localhost`.
 * rawasi:end accounts
 * rawasi:feature cms
 * And the site's: images or previews on `localhost`, visitors it cannot tell apart.
 * rawasi:end cms
 * rawasi:feature cms|attachments
 * And uploads kept in memory.
 * rawasi:end cms|attachments
 */
export function loadEnv(raw: Record<string, unknown> = process.env): Env {
  // `KEY=` in .env (as .env.example leaves the optional ones) means not set, not an empty value.
  const given = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== ''));
  const env = createEnvValidator(Env)(given);
  if (env.NODE_ENV !== 'production') return env;
  const problems = [
    // rawasi:feature accounts
    env.EMAIL_DRIVER === 'log' &&
      '  EMAIL_DRIVER: log sends nothing; set smtp or resend, or none and set it in the admin (invitations, password resets)',
    env.EMAIL_DRIVER === 'console' &&
      '  EMAIL_DRIVER: console prints emails in the log and sends nothing; set smtp or resend, or none',
    env.SMS_DRIVER === 'console' &&
      '  SMS_DRIVER: console prints reset codes in the log; set an SMS provider, or none',
    /\/\/(localhost|127\.0\.0\.1)\b/.test(env.APP_URL) &&
      '  APP_URL: links in emails would open localhost; set the web app’s address',
    // rawasi:end accounts
    // rawasi:feature cms
    /\/\/(localhost|127\.0\.0\.1)\b/.test(env.MEDIA_BASE_URL) &&
      '  MEDIA_BASE_URL: images would point at localhost; set the API’s public address + /api/v1/site/media',
    /\/\/(localhost|127\.0\.0\.1)\b/.test(env.SITE_URL) &&
      '  SITE_URL: previews would open localhost; set the public site’s address',
    !env.SITE_API_KEY &&
      '  SITE_API_KEY: all the site’s visitors would share one rate limit; set 32+ random characters here and in the site’s settings',
    // rawasi:end cms
    // rawasi:feature cms|attachments
    env.STORAGE_DRIVER === 'memory' &&
      '  STORAGE_DRIVER: memory forgets every upload at restart; set local or s3',
    // rawasi:end cms|attachments
  ].filter(Boolean);
  if (problems.length) throw new Error(`Invalid environment:\n${problems.join('\n')}`);
  return env;
}
