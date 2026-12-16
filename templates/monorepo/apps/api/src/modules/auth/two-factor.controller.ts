import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { CurrentPrincipal, SkipPermissionCheck, type Principal } from '@rawasi/nest-auth';
import { RecoveryCodesDto, TwoFactorCodeDto, TwoFactorSetupDto } from './dto/two-factor.dto';
import {
  TWO_FACTOR_SERVICE,
  type ITwoFactorService,
} from './interfaces/two-factor.service.interface';

/** A person's own two-step sign-in: nobody turns it on for someone else. */
@ApiTags('auth')
@Controller('auth/two-factor')
export class TwoFactorController {
  constructor(@Inject(TWO_FACTOR_SERVICE) private readonly twoFactor: ITwoFactorService) {}

  @Post('setup')
  @SkipPermissionCheck()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'A new secret for the authenticator app (still off until enabled with a code)',
  })
  @ApiOkResponse({ type: TwoFactorSetupDto })
  @ApiConflictResponse({ description: 'MFA_ALREADY_ENABLED' })
  setup(@CurrentPrincipal() me: Principal) {
    return this.twoFactor.setup(me.userId);
  }

  @Post('enable')
  @SkipPermissionCheck()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Turn two-step sign-in on with a code from the app' })
  @ApiOkResponse({ type: RecoveryCodesDto, description: 'The recovery codes, shown this once' })
  @ApiBadRequestResponse({ description: 'MFA_INVALID' })
  @ApiConflictResponse({ description: 'MFA_ALREADY_ENABLED; MFA_SETUP_REQUIRED' })
  @ApiTooManyRequestsResponse({ description: 'RATE_LIMITED: too many codes tried' })
  enable(@Body() dto: TwoFactorCodeDto, @CurrentPrincipal() me: Principal) {
    return this.twoFactor.enable(me.userId, dto.code);
  }

  @Post('disable')
  @SkipPermissionCheck()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Turn two-step sign-in off with a code from the app or a recovery code',
  })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'MFA_INVALID' })
  @ApiConflictResponse({ description: 'MFA_NOT_ENABLED' })
  @ApiTooManyRequestsResponse({ description: 'RATE_LIMITED: too many codes tried' })
  disable(@Body() dto: TwoFactorCodeDto, @CurrentPrincipal() me: Principal) {
    return this.twoFactor.disable(me.userId, dto.code);
  }
}
