import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { REQUEST_ID_HEADER } from './request-id';

/**
 * Paths never written to logs: credentials, tokens, cookies, passwords, one-time codes.
 * Projects add their own personal-data fields with `extraRedact`.
 */
export const DEFAULT_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.newPassword',
  '*.currentPassword',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.secret',
  '*.otp',
  '*.otpCode',
  '*.totpCode',
];

export interface PinoHttpOptionsInput {
  /** JSON lines in production, readable lines elsewhere. */
  pretty?: boolean;
  level?: string;
  extraRedact?: string[];
}

/**
 * Options for `nestjs-pino`'s `LoggerModule.forRoot({ pinoHttp: pinoHttpOptions(...) })`: one
 * request id shared with the error filter, secrets redacted, health checks not logged.
 */
export function pinoHttpOptions(input: PinoHttpOptionsInput = {}) {
  return {
    level: input.level ?? 'info',
    redact: {
      paths: [...DEFAULT_REDACT_PATHS, ...(input.extraRedact ?? [])],
      censor: '[redacted]',
    },
    genReqId: (req: IncomingMessage & { id?: string }) => {
      if (req.id) return req.id;
      const header = req.headers[REQUEST_ID_HEADER];
      return (Array.isArray(header) ? header[0] : header) ?? randomUUID();
    },
    autoLogging: { ignore: (req: IncomingMessage) => /\/health(\/|$)/.test(req.url ?? '') },
    ...(input.pretty
      ? { transport: { target: 'pino-pretty', options: { singleLine: true } } }
      : {}),
  };
}
