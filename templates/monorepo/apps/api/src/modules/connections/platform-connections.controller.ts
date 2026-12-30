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
import { STAFF_SCOPE } from './scope';

const P = PERMISSIONS.platformConnections;

/**
 * The programs of the people who run the app: they work with what a staff role holds of the
 * platform's own (the site's content, the accounts), in no organization.
 */
@ApiTags('platform')
@Controller('platform/connections')
export class PlatformConnectionsController {
  constructor(
    @Inject(CONNECTIONS_SERVICE) private readonly connections: IConnectionsService,
    @Inject(OAUTH_SERVICE) private readonly oauth: IOauthService,
  ) {}

  @Get('info')
  @RequireAnyPermission(P.view, P.create)
  @ApiOperation({
    summary: 'What a program is given to connect, and what I may allow one, as staff',
  })
  @ApiOkResponse({ type: ConnectInfoDto })
  info(@CurrentPrincipal() me: Principal) {
    return this.connections.info(STAFF_SCOPE, me);
  }

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The staff’s programs, the newest first' })
  @ApiPaginatedResponse(ConnectionDto)
  list(@CurrentPrincipal() me: Principal, @Query() q: SearchPaginationQueryDto) {
    return this.connections.list(STAFF_SCOPE, me, q);
  }

  @Get('lookup')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Pick one of the staff’s programs: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(ConnectionLookupDto)
  lookup(@Query() q: UuidLookupQueryDto) {
    return this.connections.lookup(STAFF_SCOPE, q);
  }

  @Get('calls')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What the staff’s programs asked for in the last 90 days' })
  @ApiPaginatedResponse(ConnectionCallDto)
  calls(@Query() q: ConnectionCallQueryDto) {
    return this.connections.calls(STAFF_SCOPE, q);
  }

  @Get('api')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The API as documented for the staff’s own systems' })
  @ApiOkResponse({ type: ApiReferenceDto })
  reference() {
    return this.connections.reference(STAFF_SCOPE);
  }

  @Get('openapi.json')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The same as an OpenAPI file, for Postman and code generators' })
  @ApiOkResponse({ schema: { type: 'object', additionalProperties: true } })
  openApi() {
    return this.connections.openApi(STAFF_SCOPE);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'One of the staff’s programs' })
  @ApiOkResponse({ type: ConnectionDto })
  @ApiNotFoundResponse()
  get(@CurrentPrincipal() me: Principal, @Param('id', ParseUUIDPipe) id: string) {
    return this.connections.get(STAFF_SCOPE, me, id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Connect a program for the staff with a key (shown this once)' })
  @ApiCreatedResponse({ type: ConnectionMadeDto })
  @ApiBadRequestResponse({ description: 'PERMISSION_NOT_GRANTABLE' })
  create(@CurrentPrincipal() me: Principal, @Body() dto: CreateConnectionDto) {
    return this.connections.create(STAFF_SCOPE, me, dto);
  }

  @Post('clients')
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'A client id and secret for a service that asks for them' })
  @ApiCreatedResponse({ type: OauthClientMadeDto })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR: an address that is not one to go to' })
  createClient(@Body() dto: CreateOauthClientDto) {
    return this.oauth.createClient(STAFF_SCOPE, dto);
  }

  @Post('authorize')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @RequirePermissions(P.create)
  @ApiOperation({
    summary: 'Yes: let the app that asks act for me as staff, with these permissions',
  })
  @ApiOkResponse({ type: OauthAllowedDto })
  @ApiBadRequestResponse({ description: 'CONNECT_REQUEST_INVALID, PERMISSION_NOT_GRANTABLE' })
  allow(@CurrentPrincipal() me: Principal, @Body() dto: OauthAllowDto) {
    return this.oauth.allow(STAFF_SCOPE, me, dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change what one of the staff’s programs is called, or may do' })
  @ApiOkResponse({ type: ConnectionDto })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse({ description: 'PERMISSION_NOT_GRANTABLE' })
  @ApiForbiddenResponse({ description: 'CONNECTION_NOT_YOURS' })
  update(
    @CurrentPrincipal() me: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateConnectionDto,
  ) {
    return this.connections.update(STAFF_SCOPE, me, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'End one of the staff’s programs: it is refused at once' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  end(@Param('id', ParseUUIDPipe) id: string) {
    return this.connections.end(STAFF_SCOPE, id);
  }
}
