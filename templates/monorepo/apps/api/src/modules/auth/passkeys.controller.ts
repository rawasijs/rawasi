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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import {
  AddPasskeyDto,
  PasskeyAskedDto,
  PasskeyDto,
  PasskeySignInDto,
  StartPasskeyDto,
} from './dto/passkey.dto';
import { SessionDto } from './dto/session.dto';
import { PASSKEYS_SERVICE, type IPasskeysService } from './interfaces/passkeys.service.interface';
import { SIGN_IN_LIMIT } from './auth.controller';

/** Asked for as the sign-in page opens, by everyone behind an office's one address. */
const ASK_LIMIT = { default: { limit: 60, ttl: 60_000 } };

/** Signing in with a fingerprint, a face or the device's lock; and each person's own passkeys. */
@ApiTags('auth')
@Controller('auth/passkeys')
export class PasskeysController {
  constructor(@Inject(PASSKEYS_SERVICE) private readonly passkeys: IPasskeysService) {}

  @Post('sign-in/options')
  @Public()
  @Throttle(ASK_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'What a device is asked to sign, to sign in with a passkey' })
  @ApiOkResponse({ type: PasskeyAskedDto })
  @ApiTooManyRequestsResponse()
  ask() {
    return this.passkeys.ask();
  }

  @Post('sign-in')
  @Public()
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with a passkey: no password, and no code after it' })
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse({ description: 'PASSKEY_REFUSED' })
  @ApiTooManyRequestsResponse()
  signIn(@Body() dto: PasskeySignInDto) {
    return this.passkeys.signIn(dto);
  }

  @Get()
  @SkipPermissionCheck() // a person's own
  @ApiOperation({ summary: 'My passkeys, the newest first' })
  @ApiOkResponse({ type: [PasskeyDto] })
  list(@CurrentPrincipal() me: Principal) {
    return this.passkeys.list(me.userId);
  }

  @Post('options')
  @SkipPermissionCheck() // a person's own
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'What this device is asked, to make a passkey; my password first' })
  @ApiOkResponse({ type: PasskeyAskedDto })
  @ApiBadRequestResponse({ description: 'CURRENT_PASSWORD_WRONG' })
  @ApiConflictResponse({ description: 'PASSKEY_LIMIT' })
  @ApiTooManyRequestsResponse()
  start(@Body() dto: StartPasskeyDto, @CurrentPrincipal() me: Principal) {
    return this.passkeys.start(me.userId, dto.password);
  }

  @Post()
  @SkipPermissionCheck() // a person's own
  @ApiOperation({ summary: 'Keep the passkey this device made' })
  @ApiCreatedResponse({ type: PasskeyDto })
  @ApiBadRequestResponse({ description: 'PASSKEY_REFUSED' })
  add(@Body() dto: AddPasskeyDto, @CurrentPrincipal() me: Principal) {
    return this.passkeys.add(me.userId, dto);
  }

  @Delete(':id')
  @SkipPermissionCheck() // a person's own
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'It signs nobody in any more' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.passkeys.remove(me.userId, id);
  }
}
