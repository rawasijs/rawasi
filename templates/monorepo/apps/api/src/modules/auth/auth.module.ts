import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  ACCESS_TOKEN_VERIFIER,
  AuthenticationGuard,
  PEOPLE_ONLY_PERMISSIONS,
  PermissionsGuard,
  RefreshTokens,
} from '@rawasi/nest-auth';
import { PEOPLE_ONLY } from '../../common/permissions';
import { ENV, type Env } from '../../config/env';
import { AccessTokens } from './access-tokens';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { AUTH_REPOSITORY, type IAuthRepository } from './interfaces/auth.repository.interface';
import { AUTH_SERVICE } from './interfaces/auth.service.interface';

@Module({
  controllers: [AuthController],
  providers: [
    { provide: AUTH_REPOSITORY, useClass: AuthRepository },
    AccessTokens,
    { provide: ACCESS_TOKEN_VERIFIER, useExisting: AccessTokens },
    {
      provide: RefreshTokens,
      inject: [AUTH_REPOSITORY, ENV],
      useFactory: (repo: IAuthRepository, env: Env) =>
        new RefreshTokens(repo, { ttlDays: env.REFRESH_TOKEN_DAYS }),
    },
    { provide: AUTH_SERVICE, useClass: AuthService },
    { provide: PEOPLE_ONLY_PERMISSIONS, useValue: PEOPLE_ONLY },
    // In this order for every route: rate limit, who is calling, may they do it (fail closed).
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [ACCESS_TOKEN_VERIFIER],
})
export class AuthModule {}
