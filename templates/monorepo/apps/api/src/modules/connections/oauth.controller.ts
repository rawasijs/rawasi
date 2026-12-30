import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  UseFilters,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public, SkipPermissionCheck } from '@rawasi/nest-auth';
import { OauthRequestDto, OauthRequestInfoDto } from './dto/oauth.dto';
import {
  OAUTH_SERVICE,
  type IOauthService,
  type OauthInput,
} from './interfaces/oauth.service.interface';
import { OauthErrorFilter } from './oauth-error';

/** A row each, from anyone: few an hour from one address (those nobody allows go after a week). */
const REGISTER_LIMIT = { default: { limit: 20, ttl: 3_600_000 } };
const TOKEN_LIMIT = { default: { limit: 60, ttl: 60_000 } };

/**
 * Signing in from an app (OAuth 2.1, as MCP asks for it). `register`, `token` and `revoke` are the
 * app's, in OAuth's own shapes; `request` is the consent page's, whose yes is
 * `POST /connections/authorize`.
 */
@ApiTags('connections')
@Controller('oauth')
@UseFilters(OauthErrorFilter)
export class OauthController {
  constructor(@Inject(OAUTH_SERVICE) private readonly oauth: IOauthService) {}

  // Open: an app has no account; what it gets holds nothing until a person allows it.
  @Public()
  @Throttle(REGISTER_LIMIT)
  @Post('register')
  @Header('Cache-Control', 'no-store')
  @ApiExcludeEndpoint()
  register(@Body() body: unknown) {
    return this.oauth.register(fields(body));
  }

  // Open: the code (with its proof) or the refresh token is what says who asks.
  @Public()
  @Throttle(TOKEN_LIMIT)
  @Post('token')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiExcludeEndpoint()
  token(@Body() body: unknown, @Headers('authorization') authorization?: string) {
    return this.oauth.token(fields(body), authorization);
  }

  // Open: holding the token is enough to give it up.
  @Public()
  @Throttle(TOKEN_LIMIT)
  @Post('revoke')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  revoke(@Body() body: unknown) {
    return this.oauth.revoke(fields(body));
  }

  // Anyone signed in may read who asks; saying yes takes `connections:create` where it will work.
  @Get('request')
  @SkipPermissionCheck()
  @ApiOperation({ summary: 'Which app asks to connect, and where it sends me back' })
  @ApiOkResponse({ type: OauthRequestInfoDto })
  @ApiBadRequestResponse({ description: 'CONNECT_REQUEST_INVALID' })
  request(@Query() q: OauthRequestDto) {
    return this.oauth.request(q);
  }
}

/** What an app sent: named fields, or nothing this reads. */
const fields = (body: unknown): OauthInput =>
  typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as OauthInput) : {};
