import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { API_KEY_AUTHENTICATOR, API_KEY_PREFIX, RefreshTokens } from '@rawasi/nest-auth';
import { ApiRoutes } from './api-log/api-routes';
import { CallLogMiddleware } from './api-log/call-log.middleware';
import { ConnectionAuthenticator } from './connection.authenticator';
import { REFRESH_DAYS, REFRESH_PREFIX, TOKEN_PREFIX } from './connections.constants';
import { ProgramConnectionsController } from './connections.controller';
import { ConnectionsRepository } from './connections.repository';
import { ConnectionsService } from './connections.service';
import {
  CONNECTIONS_REPOSITORY,
  type IConnectionsRepository,
} from './interfaces/connections.repository.interface';
import { CONNECTIONS_SERVICE } from './interfaces/connections.service.interface';
import { OAUTH_SERVICE } from './interfaces/oauth.service.interface';
import { TidyConnectionsHandler } from './jobs/tidy-connections.handler';
import { McpController } from './mcp.controller';
import { McpTools } from './mcp-tools';
import { OauthController } from './oauth.controller';
import { OauthService } from './oauth.service';
// rawasi:feature organizations
import { PlatformConnectionsController } from './platform-connections.controller';
// rawasi:end organizations

@Module({
  controllers: [
    ProgramConnectionsController,
    // rawasi:feature organizations
    PlatformConnectionsController,
    // rawasi:end organizations
    OauthController,
    McpController,
  ],
  providers: [
    { provide: CONNECTIONS_REPOSITORY, useClass: ConnectionsRepository },
    { provide: CONNECTIONS_SERVICE, useClass: ConnectionsService },
    { provide: OAUTH_SERVICE, useClass: OauthService },
    {
      provide: RefreshTokens,
      inject: [CONNECTIONS_REPOSITORY],
      // An app that never got the answer to its refresh asks once more with the spent token.
      useFactory: (repo: IConnectionsRepository) =>
        new RefreshTokens(repo, {
          prefix: REFRESH_PREFIX,
          ttlDays: REFRESH_DAYS,
          overlapSeconds: 30,
        }),
    },
    TidyConnectionsHandler,
    ApiRoutes,
    McpTools,
    // Who a program's token stands for: the authentication guard asks (AuthModule).
    { provide: API_KEY_AUTHENTICATOR, useClass: ConnectionAuthenticator },
    { provide: API_KEY_PREFIX, useValue: TOKEN_PREFIX },
  ],
  exports: [API_KEY_AUTHENTICATOR, API_KEY_PREFIX],
})
export class ConnectionsModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CallLogMiddleware).forRoutes('{*path}');
  }
}
