import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentPrincipal, Public, SkipPermissionCheck, type Principal } from '@rawasi/nest-auth';
import { sessionIdOf } from './access-tokens';
import { SIGN_IN_LIMIT } from './auth.controller';
import { ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto } from './dto/password.dto';
import {
  PASSWORD_SERVICE,
  type IPasswordService,
  type ResetDestination,
} from './interfaces/password.service.interface';

const destination = (dto: ForgotPasswordDto): ResetDestination =>
  dto.email !== undefined ? { email: dto.email } : { mobile: dto.mobile! };

@ApiTags('auth')
@Controller('auth/password')
export class PasswordController {
  constructor(@Inject(PASSWORD_SERVICE) private readonly passwords: IPasswordService) {}

  @Post('forgot')
  @Public()
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Send a reset code to the account’s email or mobile',
    description:
      'The same answer whether or not the account exists. A code works once, for a few minutes; another is sent a minute later at the soonest.',
  })
  @ApiAcceptedResponse()
  @ApiTooManyRequestsResponse()
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.passwords.forgot(destination(dto));
  }

  @Post('reset')
  @Public()
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'A new password with the code that was sent: signs out everywhere' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'OTP_INVALID; OTP_EXPIRED: ask for a new code' })
  @ApiTooManyRequestsResponse()
  reset(@Body() dto: ResetPasswordDto) {
    return this.passwords.reset(destination(dto), dto.code, dto.password);
  }

  @Post('change')
  @SkipPermissionCheck() // a person's own password
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'My new password, with my current one: signs out my other devices' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'CURRENT_PASSWORD_WRONG' })
  change(@Body() dto: ChangePasswordDto, @CurrentPrincipal() me: Principal) {
    return this.passwords.change(me.userId, sessionIdOf(me), dto.currentPassword, dto.newPassword);
  }
}
