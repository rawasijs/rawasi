import type { ServerResponse } from 'node:http';
import { Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { answerJson } from './answer-json';

/** Refused in OAuth's own words (RFC 6749, 5.2): apps read `error`, not this API's codes. */
export class OauthError extends Error {
  constructor(
    readonly code:
      | 'invalid_request'
      | 'invalid_client'
      | 'invalid_grant'
      | 'invalid_target'
      | 'unsupported_grant_type'
      | 'invalid_redirect_uri'
      | 'invalid_client_metadata',
    description: string,
  ) {
    super(description);
  }
}

@Catch(OauthError)
export class OauthErrorFilter implements ExceptionFilter<OauthError> {
  catch(e: OauthError, host: ArgumentsHost): void {
    answerJson(
      host.switchToHttp().getResponse<ServerResponse>(),
      e.code === 'invalid_client' ? 401 : 400,
      { error: e.code, error_description: e.message },
      { 'Cache-Control': 'no-store' },
    );
  }
}
