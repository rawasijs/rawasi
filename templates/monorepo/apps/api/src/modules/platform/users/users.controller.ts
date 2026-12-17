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
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, LookupQueryDto } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import { CreateUserDto } from './dto/create-user.dto';
import { FilterUserDto } from './dto/filter-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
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
  lookup(@Query() q: LookupQueryDto) {
    return this.users.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'An account, with its organizations' })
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
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.users.update)
  @ApiOperation({
    summary: 'Change an account (a new password or deactivation signs them out everywhere)',
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_SELF_CHANGE' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.users.update(id, dto, me.userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.users.delete)
  @ApiOperation({ summary: 'Delete an account (and its memberships)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_SELF_CHANGE' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.users.remove(id, me.userId);
  }
}
