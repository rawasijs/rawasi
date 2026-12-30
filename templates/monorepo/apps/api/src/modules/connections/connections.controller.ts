import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentPrincipal,
  RequireAnyPermission,
  RequirePermissions,
  type Principal,
} from '@rawasi/nest-auth';
import {
  ApiPaginatedResponse,
  SearchPaginationQueryDto,
  UuidLookupQueryDto,
} from '@rawasi/nest-common';
import { PERMISSIONS } from '../../common/permissions';
import { ApiReferenceDto, ConnectionCallDto, ConnectionCallQueryDto } from './dto/api.dto';
import {
  ConnectInfoDto,
  ConnectionDto,
  ConnectionLookupDto,
  ConnectionMadeDto,
  CreateConnectionDto,
  UpdateConnectionDto,
} from './dto/connection.dto';
import {
  OauthClientMadeDto,
  CreateOauthClientDto,
  OauthAllowDto,
  OauthAllowedDto,
} from './dto/oauth.dto';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from './interfaces/connections.service.interface';
import { OAUTH_SERVICE, type IOauthService } from './interfaces/oauth.service.interface';
import { Scope } from './scope';

const P = PERMISSIONS.connections;

/**
 * The programs connected over MCP or the API: each acts for the person who connected it.
 * rawasi:feature organizations
 * These work in the organization the request acts in; the staff's are at `/platform/connections`.
 * rawasi:end organizations
 */
@ApiTags('connections')
@Controller('connections')
export class ProgramConnectionsController {
  constructor(
    @Inject(CONNECTIONS_SERVICE) private readonly connections: IConnectionsService,
    @Inject(OAUTH_SERVICE) private readonly oauth: IOauthService,
  ) {}

  @Get('info')
  @RequireAnyPermission(P.view, P.create)
  @ApiOperation({ summary: 'What a program is given to connect, and what I may allow one' })
  @ApiOkResponse({ type: ConnectInfoDto })
  info(@Scope() scope: string, @CurrentPrincipal() me: Principal) {
    return this.connections.info(scope, me);
  }

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The programs connected, the newest first' })
  @ApiPaginatedResponse(ConnectionDto)
  list(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Query() q: SearchPaginationQueryDto,
  ) {
    return this.connections.list(scope, me, q);
  }

  @Get('lookup')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Pick a connected program: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(ConnectionLookupDto)
  lookup(@Scope() scope: string, @Query() q: UuidLookupQueryDto) {
    return this.connections.lookup(scope, q);
  }

  @Get('calls')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What the connected programs asked for in the last 90 days' })
  @ApiPaginatedResponse(ConnectionCallDto)
  calls(@Scope() scope: string, @Query() q: ConnectionCallQueryDto) {
    return this.connections.calls(scope, q);
  }

  @Get('api')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The API as documented for the company’s own systems' })
  @ApiOkResponse({ type: ApiReferenceDto })
  reference(@Scope() scope: string) {
    return this.connections.reference(scope);
  }

  @Get('openapi.json')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The same as an OpenAPI file, for Postman and code generators' })
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  openApi(@Scope() scope: string) {
    return this.connections.openApi(scope);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A connected program' })
  @ApiOkResponse({ type: ConnectionDto })
  @ApiNotFoundResponse()
  get(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.connections.get(scope, me, id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Connect a program with a key (shown this once)' })
  @ApiCreatedResponse({ type: ConnectionMadeDto })
  @ApiBadRequestResponse({ description: 'PERMISSION_NOT_GRANTABLE' })
  create(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Body() dto: CreateConnectionDto,
  ) {
    return this.connections.create(scope, me, dto);
  }

  @Post('clients')
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'A client id and secret for a service that asks for them' })
  @ApiCreatedResponse({ type: OauthClientMadeDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR: an address that is not one to go to' })
  createClient(@Scope() scope: string, @Body() dto: CreateOauthClientDto) {
    return this.oauth.createClient(scope, dto);
  }

  @Post('authorize')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Yes: let the app that asks act for me, with these permissions' })
  @ApiOkResponse({ type: OauthAllowedDto })
  @ApiBadRequestResponse({ description: 'CONNECT_REQUEST_INVALID, PERMISSION_NOT_GRANTABLE' })
  allow(@Scope() scope: string, @CurrentPrincipal() me: Principal, @Body() dto: OauthAllowDto) {
    return this.oauth.allow(scope, me, dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change what a program is called, or may do' })
  @ApiOkResponse({ type: ConnectionDto })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse({ description: 'PERMISSION_NOT_GRANTABLE' })
  @ApiForbiddenResponse({ description: 'CONNECTION_NOT_YOURS' })
  update(
    @Scope() scope: string,
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateConnectionDto,
  ) {
    return this.connections.update(scope, me, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'End a connection: its program is refused at once' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  end(@Scope() scope: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.connections.end(scope, id);
  }
}
