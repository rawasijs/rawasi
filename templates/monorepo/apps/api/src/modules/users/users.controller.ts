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
import { PERMISSIONS } from '../../common/permissions';
import { CreateUserDto } from './dto/create-user.dto';
import { FilterUserDto } from './dto/filter-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserLookupDto, UserResponseDto } from './dto/user-response.dto';
import { USERS_SERVICE, type IUsersService } from './interfaces/users.service.interface';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(@Inject(USERS_SERVICE) private readonly users: IUsersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'List people (search by name or email, filter by role and status)' })
  @ApiPaginatedResponse(UserResponseDto)
  list(@Query() q: FilterUserDto) {
    return this.users.list(q);
  }

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'Pick a person: 15 per page, search, includeIds' })
  @ApiPaginatedResponse(UserLookupDto)
  lookup(@Query() q: LookupQueryDto) {
    return this.users.lookup(q);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.users.view)
  @ApiOperation({ summary: 'A person' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.get(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.users.create)
  @ApiOperation({ summary: 'Add a person with a first password' })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({ description: 'USER_EMAIL_TAKEN' })
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.users.update)
  @ApiOperation({ summary: 'Change a person (a new password or deactivation signs them out)' })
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
  @ApiOperation({ summary: 'Delete a person' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'USER_SELF_CHANGE' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentPrincipal() me: Principal) {
    return this.users.remove(id, me.userId);
  }
}
