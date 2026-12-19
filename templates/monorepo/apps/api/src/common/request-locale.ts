import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Locale } from '@rawasi/shared';

/** The language a file is written in: the request's `Accept-Language`, Arabic unless it is English. */
export const RequestLocale = createParamDecorator((_: unknown, ctx: ExecutionContext): Locale => {
  const header = ctx
    .switchToHttp()
    .getRequest<{ headers: Record<string, string | string[] | undefined> }>().headers[
    'accept-language'
  ];
  const first = Array.isArray(header) ? header[0] : header;
  return first?.trim().toLowerCase().startsWith('en') ? 'en' : 'ar';
});
