import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentPrincipal, Public, SkipPermissionCheck, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, PaginationQueryDto } from '@rawasi/nest-common';
import { sessionIdOf } from './access-tokens';
import { LoginDto, RefreshDto, SignUpDto } from './dto/login.dto';
import { DeviceSessionDto, MeDto, SessionDto, SignUpStatusDto } from './dto/session.dto';
import { AUTH_SERVICE, type IAuthService } from './interfaces/auth.service.interface';

/** Sign-in attempts per address per minute (resets and codes share it). */
export const SIGN_IN_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AUTH_SERVICE) private readonly auth: IAuthService) {}

  @Post('login')
  @Public()
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in with email and password (and the authenticator code when it is on)',
  })
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse({
    description:
      'INVALID_CREDENTIALS; MFA_REQUIRED: send it again with `code`; MFA_INVALID: a wrong code',
  })
  @ApiTooManyRequestsResponse()
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('sign-up')
  @Public()
  @ApiOperation({ summary: 'Whether anyone may sign up (SIGN_UP=open): the apps show the way' })
  @ApiOkResponse({ type: SignUpStatusDto })
  signUpStatus() {
    return this.auth.signUpStatus();
  }

  @Post('sign-up')
  @Public()
  @Throttle(SIGN_IN_LIMIT)
  @ApiOperation({ summary: 'Sign up (SIGN_UP=open): my account, signed in' })
  @ApiCreatedResponse({ type: SessionDto })
  @ApiForbiddenResponse({ description: 'SIGN_UP_CLOSED' })
  @ApiConflictResponse({ description: 'USER_EMAIL_TAKEN; USER_MOBILE_TAKEN' })
  @ApiTooManyRequestsResponse()
  signUp(@Body() dto: SignUpDto) {
    return this.auth.signUp(dto);
  }

  // The API's usual limit, not sign-in's: every page load of every person behind an office's one
  // address comes here, and a refresh token is too long to guess.
  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'A new access token; the refresh token is spent and replaced' })
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED: sign in again' })
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign out: the refresh token and its family stop working' })
  @ApiNoContentResponse()
  logout(@Body() dto: RefreshDto) {
    return this.auth.logout(dto.refreshToken);
  }

  @Get('me')
  @SkipPermissionCheck() // a person's own account
  @ApiOperation({ summary: 'Who I am and what I may do' })
  @ApiOkResponse({ type: MeDto })
  me(@CurrentPrincipal() me: Principal) {
    return this.auth.me(me.userId);
  }

  @Get('sessions')
  @SkipPermissionCheck() // a person's own devices
  @ApiOperation({ summary: 'My signed-in devices, last used first (`current`: this one)' })
  @ApiPaginatedResponse(DeviceSessionDto)
  sessions(@Query() q: PaginationQueryDto, @CurrentPrincipal() me: Principal) {
    return this.auth.sessions(me.userId, sessionIdOf(me), q);
  }

  @Delete('sessions')
  @SkipPermissionCheck() // a person's own devices
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign out every other device of mine (this one stays signed in)' })
  @ApiNoContentResponse()
  endOtherSessions(@CurrentPrincipal() me: Principal) {
    return this.auth.endOtherSessions(me.userId, sessionIdOf(me));
  }

  @Delete('sessions/:id')
  @SkipPermissionCheck() // a person's own devices
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign one of my devices out, at once' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Not mine, or already signed out' })
  endSession(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.auth.endSession(me.userId, id);
  }
}
