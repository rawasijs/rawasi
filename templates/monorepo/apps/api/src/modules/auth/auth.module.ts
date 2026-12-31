import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ACCESS_TOKEN_VERIFIER,
  AuthenticationGuard,
  OtpChallenges,
  PEOPLE_ONLY_PERMISSIONS,
  PermissionsGuard,
  RefreshTokens,
} from '@rawasi/nest-auth';
import { PEOPLE_ONLY } from '../../common/permissions';
// rawasi:feature connections
import { ConnectionsModule } from '../connections/connections.module';
// rawasi:end connections
// rawasi:feature organizations
import { OrganizationsModule } from '../organizations/organizations.module';
// rawasi:end organizations
import { ENV, type Env } from '../../config/env';
import { AccessTokens } from './access-tokens';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { AUTH_REPOSITORY, type IAuthRepository } from './interfaces/auth.repository.interface';
import { AUTH_SERVICE } from './interfaces/auth.service.interface';
import { OTP_REPOSITORY, type IOtpRepository } from './interfaces/otp.repository.interface';
import { PASSWORD_SERVICE } from './interfaces/password.service.interface';
import { TWO_FACTOR_SERVICE } from './interfaces/two-factor.service.interface';
import { SendResetCodeHandler } from './jobs/send-reset-code.handler';
import { OtpRepository } from './otp.repository';
import { PASSKEYS_REPOSITORY } from './interfaces/passkeys.repository.interface';
import { PASSKEYS_SERVICE } from './interfaces/passkeys.service.interface';
import { PasskeysController } from './passkeys.controller';
import { PasskeysRepository } from './passkeys.repository';
import { PasskeysService } from './passkeys.service';
import { PasswordController } from './password.controller';
import { PasswordService } from './password.service';
import { TwoFactorController } from './two-factor.controller';
import { TwoFactorService } from './two-factor.service';

@Module({
  imports: [
    // rawasi:feature organizations
    OrganizationsModule,
    // rawasi:end organizations
    // rawasi:feature connections
    // Programs that sign in with a token of their own (API_KEY_AUTHENTICATOR).
    ConnectionsModule,
    // rawasi:end connections
  ],
  controllers: [AuthController, PasswordController, TwoFactorController, PasskeysController],
  providers: [
    SendResetCodeHandler,
    { provide: AUTH_REPOSITORY, useClass: AuthRepository },
    { provide: OTP_REPOSITORY, useClass: OtpRepository },
    AccessTokens,
    { provide: ACCESS_TOKEN_VERIFIER, useExisting: AccessTokens },
    {
      provide: RefreshTokens,
      inject: [AUTH_REPOSITORY, ENV],
      useFactory: (repo: IAuthRepository, env: Env) =>
        // A page loaded again before its refresh was answered sends the spent token once more: for
        // half a minute that is the same browser, not a thief.
        new RefreshTokens(repo, { ttlDays: env.REFRESH_TOKEN_DAYS, overlapSeconds: 30 }),
    },
    {
      provide: OtpChallenges,
      inject: [OTP_REPOSITORY],
      useFactory: (store: IOtpRepository) => new OtpChallenges(store),
    },
    { provide: AUTH_SERVICE, useClass: AuthService },
    { provide: PASSWORD_SERVICE, useClass: PasswordService },
    { provide: TWO_FACTOR_SERVICE, useClass: TwoFactorService },
    { provide: PASSKEYS_REPOSITORY, useClass: PasskeysRepository },
    { provide: PASSKEYS_SERVICE, useClass: PasskeysService },
    { provide: PEOPLE_ONLY_PERMISSIONS, useValue: PEOPLE_ONLY },
    // For every route, after the rate limit (AppModule's): who is calling, may they do it (fail
    // closed).
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [ACCESS_TOKEN_VERIFIER],
})
export class AuthModule {}
