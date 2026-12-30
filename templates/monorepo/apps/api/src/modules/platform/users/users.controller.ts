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
  Patch,
  Post,
  Put,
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
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, UuidLookupQueryDto } from '@rawasi/nest-common';
import { actorOf } from '../../../common/authority';
import { PERMISSIONS } from '../../../common/permissions';
import { CreateUserDto } from './dto/create-user.dto';
import { FilterUserDto } from './dto/filter-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SetUserAccessDto, UserAccessDto } from './dto/user-access.dto';
import { UserLookupDto, UserResponseDto } from './dto/user-response.dto';
import { USERS_SERVICE, type IUsersService } from './interfaces/users.service.interface';

/** Every account in the app, for the people who run it. */
@ApiTags('platform')
@Controller('platform/users')
export class UsersController {
  constructor(@Inject(USERS_SERVICE) private readonly users: IUsersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({
    summary: 'Every account (search by name, email or mobile; filter by staff role and status)',
  })
  @ApiPaginatedResponse(UserResponseDto)
  list(@Query() q: FilterUserDto) {
    return this.users.list(q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'Pick an account: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(UserLookupDto)
  lookup(@Query() q: UuidLookupQueryDto) {
    return this.users.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'An account' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.get(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.users.create)
  @ApiOperation({ summary: 'Add an account with a first password (staff, or someone to add)' })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({ description: 'USER_EMAIL_TAKEN' })
  @ApiForbiddenResponse({ description: 'PERMISSION_NOT_YOURS' })
  create(@Body() dto: CreateUserDto, @CurrentPrincipal() me: Principal) {
    return this.users.create(dto, actorOf(me));
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.users.update)
  @ApiOperation({
    summary: 'Change an account (a new password or deactivation signs them out everywhere)',
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_SELF_CHANGE' })
  @ApiForbiddenResponse({ description: 'USER_ABOVE_YOU, PERMISSION_NOT_YOURS' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.users.update(id, dto, actorOf(me));
  }

  @Get(':id/access')
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({
    summary: 'What a person may do and why: their role, what was given to them and taken from them',
  })
  @ApiOkResponse({ type: UserAccessDto })
  @ApiNotFoundResponse()
  access(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.users.access(id, actorOf(me));
  }

  @Put(':id/access')
  @RequirePermissions(PERMISSIONS.users.update)
  @ApiOperation({
    summary: 'Set what a person may do: their role, and permissions given to or taken from them',
  })
  @ApiOkResponse({ type: UserAccessDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_SELF_CHANGE, LAST_ADMIN' })
  @ApiForbiddenResponse({ description: 'USER_ABOVE_YOU, PERMISSION_NOT_YOURS' })
  setAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserAccessDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.users.setAccess(id, dto, actorOf(me));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.users.delete)
  @ApiOperation({ summary: 'Delete an account (and its memberships)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_SELF_CHANGE' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.users.remove(id, actorOf(me));
  }
}
