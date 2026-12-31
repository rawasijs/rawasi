import { ValidationPipe, type INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { AllExceptionsFilter, type AllExceptionsFilterOptions } from './all-exceptions.filter';
import { CleanInputPipe } from './clean-input';
import { requestContextMiddleware } from './request-context';
import { requestIdMiddleware } from './request-id';
import { validationExceptionFactory } from './validation';

export interface SetupAppOptions {
  /** Global route prefix (default `api`; e.g. `api/v1`). */
  prefix?: string;
  /** Allowed browser origins; omit to leave CORS off (same-origin behind a proxy). */
  corsOrigins?: string[];
  /** Security headers (default true). */
  helmet?: boolean;
  /** Proxy hops to trust for the client address (Express `trust proxy`). */
  trustProxyHops?: number;
  /** Error message translation (see AllExceptionsFilterOptions); default on. */
  translateErrors?: AllExceptionsFilterOptions['translate'];
  /** Told of every answer of 500 and above (see AllExceptionsFilterOptions). */
  onError?: AllExceptionsFilterOptions['onError'];
  /**
   * Clean every request's text before validation (`CleanInputPipe`): direction marks and
   * zero-width spaces from pasted text removed, values trimmed, Arabic digits in numeric values
   * made Latin. Default false.
   */
  cleanInput?: boolean;
}

/**
 * Everything main.ts and the e2e tests share, so tests run the real pipeline: prefix, request
 * ids, security headers, CORS, strict validation with field errors, the one error filter, and
 * shutdown hooks.
 */
export function setupApp(app: INestApplication, options: SetupAppOptions = {}): void {
  const { prefix = 'api', corsOrigins, helmet: useHelmet = true, trustProxyHops } = options;

  app.setGlobalPrefix(prefix);
  if (trustProxyHops !== undefined) {
    const http = app.getHttpAdapter().getInstance() as { set?: (k: string, v: unknown) => void };
    http.set?.('trust proxy', trustProxyHops);
  }
  app.use(requestIdMiddleware());
  app.use(requestContextMiddleware());
  if (useHelmet) app.use(helmet());
  if (corsOrigins && corsOrigins.length > 0) {
    app.enableCors({ origin: corsOrigins, credentials: true });
  }
  app.useGlobalPipes(
    ...(options.cleanInput ? [new CleanInputPipe()] : []),
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.useGlobalFilters(
    new AllExceptionsFilter({ translate: options.translateErrors, onError: options.onError }),
  );
  app.enableShutdownHooks();
}
