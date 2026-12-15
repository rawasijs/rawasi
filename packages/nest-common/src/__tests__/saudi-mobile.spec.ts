import 'reflect-metadata';
import { Body, Controller, Post, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { IsOptional, validateSync } from 'class-validator';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ApiErrorBody } from '@rawasi/shared';
import { IS_SAUDI_MOBILE, IsSaudiMobile } from '../saudi-mobile';
import { setupApp } from '../setup-app';

class ContactDto {
  @IsSaudiMobile()
  phone!: string;

  @IsOptional()
  @IsSaudiMobile()
  otherPhone?: string | null;

  @IsOptional()
  @IsSaudiMobile({ each: true })
  more?: string[];
}

const check = (plain: object) => {
  const dto = plainToInstance(ContactDto, plain);
  return { dto, errors: validateSync(dto) };
};

describe('IsSaudiMobile', () => {
  it.each(['0551234567', '551234567', '+966 55 123 4567', '00966551234567', '٠٥٥١٢٣٤٥٦٧'])(
    'turns %s into +966551234567',
    (typed) => {
      const { dto, errors } = check({ phone: typed });
      expect(errors).toEqual([]);
      expect(dto.phone).toBe('+966551234567');
    },
  );

  it.each([['0112345678'], ['05512345'], ['not a number'], [''], [551234567], [null]])(
    'refuses %j with the isSaudiMobile rule',
    (typed) => {
      const { errors } = check({ phone: typed });
      expect(errors).toHaveLength(1);
      expect(errors[0]!.property).toBe('phone');
      expect(Object.keys(errors[0]!.constraints ?? {})).toEqual([IS_SAUDI_MOBILE]);
    },
  );

  it('leaves an optional number out, and checks it when given', () => {
    expect(check({ phone: '0551234567', otherPhone: null }).errors).toEqual([]);
    expect(check({ phone: '0551234567' }).errors).toEqual([]);
    const { dto, errors } = check({ phone: '0551234567', otherPhone: '0561234567' });
    expect(errors).toEqual([]);
    expect(dto.otherPhone).toBe('+966561234567');
    expect(check({ phone: '0551234567', otherPhone: '123' }).errors[0]!.property).toBe(
      'otherPhone',
    );
  });

  it('checks each number of a list', () => {
    const { dto, errors } = check({ phone: '0551234567', more: ['0561234567', '+966571234567'] });
    expect(errors).toEqual([]);
    expect(dto.more).toEqual(['+966561234567', '+966571234567']);
    const bad = check({ phone: '0551234567', more: ['0561234567', 'x'] }).errors[0]!;
    expect(bad.constraints?.[IS_SAUDI_MOBILE]).toBe(
      'each value in more must be a Saudi mobile number, like 0551234567',
    );
  });
});

@Controller('contacts')
class ContactsController {
  @Post()
  create(@Body() body: ContactDto) {
    return body;
  }
}

describe('IsSaudiMobile through setupApp', () => {
  let app: INestApplication;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];
  beforeAll(async () => {
    const m = await Test.createTestingModule({ controllers: [ContactsController] }).compile();
    app = m.createNestApplication({ logger: false });
    setupApp(app);
    await app.init();
  });
  afterAll(() => app.close());

  it('hands the handler the normalized number', async () => {
    const res = await request(server())
      .post('/api/contacts')
      .send({ phone: '055 123 4567' })
      .expect(201);
    expect(res.body).toEqual({ phone: '+966551234567' });
  });

  it('answers 400 naming the field and the rule', async () => {
    const res = await request(server()).post('/api/contacts').send({ phone: '0112345678' });
    expect(res.status).toBe(400);
    expect((res.body as ApiErrorBody).errors).toEqual([
      {
        code: 'VALIDATION_ERROR',
        field: 'phone',
        message: 'phone must be a Saudi mobile number, like 0551234567',
        meta: { rule: IS_SAUDI_MOBILE },
      },
    ]);
  });
});
