import 'reflect-metadata';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  NotFoundException,
  Post,
  Query,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEmail, IsString, MinLength, ValidateNested } from 'class-validator';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { paginated, type ApiErrorBody } from '@rawasi/shared';
import { AppError } from '../app-error';
import { buildOpenApi } from '../openapi';
import { ApiPaginatedResponse, LookupQueryDto, SearchPaginationQueryDto } from '../pagination';
import { REQUEST_ID_HEADER } from '../request-id';
import { setupApp } from '../setup-app';

class AddressDto {
  @IsString()
  @MinLength(2)
  city!: string;
}

class CreateUserDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address!: AddressDto;
}

class UserDto {
  @ApiProperty()
  id!: string;
}

@Controller('users')
class UsersController {
  @Get()
  @ApiPaginatedResponse(UserDto)
  list(@Query() query: SearchPaginationQueryDto) {
    return paginated(
      [{ search: query.search ?? null, skip: query.skip }],
      1,
      query.page,
      query.limit,
    );
  }

  @Get('lookup')
  lookup(@Query() query: LookupQueryDto) {
    return { limit: query.limit, includeIds: query.includeIds ?? [] };
  }

  @Post()
  create(@Body() dto: CreateUserDto) {
    if (dto.email === 'taken@example.invalid') {
      throw AppError.conflict('ALREADY_EXISTS', 'Email is taken', 'email');
    }
    return { ok: true };
  }

  @Get('missing')
  missing() {
    throw new NotFoundException('User not found');
  }

  @Get('boom')
  boom() {
    throw new Error('secret database detail');
  }
}

let app: INestApplication;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ controllers: [UsersController] }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  setupApp(app, { prefix: 'api/v1' });
  await app.init();
});

afterAll(async () => {
  await app.close();
});

const server = () => app.getHttpServer() as Parameters<typeof request>[0];

describe('setupApp + AllExceptionsFilter', () => {
  it('applies the prefix and default pagination', async () => {
    const res = await request(server()).get('/api/v1/users').expect(200);
    expect(res.body).toEqual({
      data: [{ search: null, skip: 0 }],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
  });

  it('normalizes search and computes skip', async () => {
    const res = await request(server())
      .get('/api/v1/users')
      .query({ page: '3', limit: '10', search: '  ٠٥٥ ' })
      .expect(200);
    expect((res.body as { data: unknown[] }).data[0]).toEqual({ search: '055', skip: 20 });
  });

  it('refuses a limit over 100 with a coded field error', async () => {
    const res = await request(server()).get('/api/v1/users?limit=500').expect(400);
    const body = res.body as ApiErrorBody;
    expect(body.errors[0]).toMatchObject({ code: 'VALIDATION_ERROR', field: 'limit' });
  });

  it('defaults lookups to 15 and splits includeIds', async () => {
    const res = await request(server()).get('/api/v1/users/lookup?includeIds=a, b,,c').expect(200);
    expect(res.body).toEqual({ limit: 15, includeIds: ['a', 'b', 'c'] });
  });

  it('reports nested validation errors with their path', async () => {
    const res = await request(server())
      .post('/api/v1/users')
      .send({ email: 'nope', address: { city: 'x' } })
      .expect(400);
    const body = res.body as ApiErrorBody;
    expect(body.errors.map((e) => e.field)).toEqual(['email', 'address.city']);
    expect(body).toMatchObject({ statusCode: 400, error: 'BAD_REQUEST', path: '/api/v1/users' });
  });

  it('refuses unknown fields as BAD_REQUEST', async () => {
    const res = await request(server())
      .post('/api/v1/users')
      .send({ email: 'a@example.invalid', address: { city: 'Riyadh' }, role: 'admin' })
      .expect(400);
    expect((res.body as ApiErrorBody).errors[0]).toMatchObject({
      code: 'BAD_REQUEST',
      field: 'role',
    });
  });

  it('passes an AppError through with its code and field', async () => {
    const res = await request(server())
      .post('/api/v1/users')
      .send({ email: 'taken@example.invalid', address: { city: 'Riyadh' } })
      .expect(HttpStatus.CONFLICT);
    expect((res.body as ApiErrorBody).errors).toEqual([
      { code: 'ALREADY_EXISTS', message: 'Email is taken', field: 'email' },
    ]);
  });

  it('gives a Nest exception the code of its status', async () => {
    const res = await request(server()).get('/api/v1/users/missing').expect(404);
    expect((res.body as ApiErrorBody).errors[0]).toEqual({
      code: 'NOT_FOUND',
      message: 'User not found',
    });
  });

  it('never leaks the cause of a 500', async () => {
    const res = await request(server()).get('/api/v1/users/boom').expect(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect((res.body as ApiErrorBody).errors[0]?.code).toBe('INTERNAL_ERROR');
  });

  it('keeps a safe caller request id and echoes it', async () => {
    const res = await request(server())
      .get('/api/v1/users/missing')
      .set(REQUEST_ID_HEADER, 'req-12345678')
      .expect(404);
    expect(res.headers[REQUEST_ID_HEADER]).toBe('req-12345678');
    expect((res.body as ApiErrorBody).requestId).toBe('req-12345678');
  });

  it('replaces an unsafe request id with a new one', async () => {
    const res = await request(server())
      .get('/api/v1/users/missing')
      .set(REQUEST_ID_HEADER, 'bad id <script>')
      .expect(404);
    expect(res.headers[REQUEST_ID_HEADER]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('sets security headers', async () => {
    const res = await request(server()).get('/api/v1/users').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('buildOpenApi', () => {
  it('names operations Controller_method and documents paginated responses', () => {
    const doc = buildOpenApi(app, { title: 'Test API' });
    const op = doc.paths['/api/v1/users']?.get;
    expect(op?.operationId).toBe('Users_list');
    expect(JSON.stringify(op?.responses)).toContain('"meta"');
    expect(doc.components?.securitySchemes).toHaveProperty('api-key');
  });
});
