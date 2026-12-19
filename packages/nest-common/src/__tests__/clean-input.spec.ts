import 'reflect-metadata';
import { Body, Controller, Get, Post, Query, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanInput } from '../clean-input';
import { setupApp } from '../setup-app';

class PersonDto {
  @IsString() name: string;
  @Type(() => Number) @IsInt() age: number;
  @IsString() mobile: string;
  @IsString() password: string;
  @IsOptional() @IsString({ each: true }) tags?: string[];
}
class FindDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @Type(() => Number) @IsInt() page?: number;
}

@Controller('people')
class PeopleController {
  @Post()
  create(@Body() body: PersonDto) {
    return body;
  }
  @Get()
  find(@Query() q: FindDto) {
    return q;
  }
}

describe('cleanInput', () => {
  it('cleans strings deep in objects and arrays, and leaves passwords and secrets as typed', () => {
    expect(
      cleanInput({
        name: ' أحمد\u200f ',
        items: [{ qty: '٣' }, '\ufeffنص'],
        password: ' ١٢٣\u200f',
        clientSecret: ' x ',
      }),
    ).toEqual({
      name: 'أحمد',
      items: [{ qty: '3' }, 'نص'],
      password: ' ١٢٣\u200f',
      clientSecret: ' x ',
    });
  });
  it('leaves what is not plain data alone', () => {
    const date = new Date(0);
    const buffer = Buffer.from('x');
    expect(cleanInput(date)).toBe(date);
    expect(cleanInput(buffer)).toBe(buffer);
    expect(cleanInput(7)).toBe(7);
    expect(cleanInput(null)).toBeNull();
  });
});

describe('setupApp({ cleanInput: true })', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const ref = await Test.createTestingModule({ controllers: [PeopleController] }).compile();
    app = ref.createNestApplication({ logger: false });
    setupApp(app, { cleanInput: true });
    await app.init();
  });
  afterAll(() => app.close());

  it('validates what people type in Arabic digits, with the marks pasted text carries removed', async () => {
    const res = await request(app.getHttpServer() as Parameters<typeof request>[0])
      .post('/api/people')
      .send({
        name: '\u202bسارة\u202c ',
        age: '٣٢',
        mobile: '٠٥٥١٢٣٤٥٦٧',
        password: 'كلمة\u200f',
        tags: [' عميل\u200b'],
      })
      .expect(201);
    expect(res.body).toEqual({
      name: 'سارة',
      age: 32,
      mobile: '0551234567',
      password: 'كلمة\u200f',
      tags: ['عميل'],
    });
  });

  it('cleans the query too', async () => {
    const res = await request(app.getHttpServer() as Parameters<typeof request>[0])
      .get('/api/people')
      .query({ q: ' أحمد\u200f', page: '٢' })
      .expect(200);
    expect(res.body).toEqual({ q: 'أحمد', page: 2 });
  });
});
