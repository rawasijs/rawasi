import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsOptional, validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { IS_PHONE, IsPhone } from '../phone';

class VisitorDto {
  @IsPhone()
  phone!: string;

  @IsOptional()
  @IsPhone({ each: true })
  more?: string[];
}

const check = (plain: object) => {
  const dto = plainToInstance(VisitorDto, plain);
  return { dto, errors: validateSync(dto) };
};

describe('IsPhone', () => {
  it.each([
    ['٠٥٥١٢٣٤٥٦٧', '+966551234567'],
    ['00971 50 123 4567', '+971501234567'],
    ['+965 9876 5432', '+96598765432'],
  ])('turns %s into %s', (typed, stored) => {
    const { dto, errors } = check({ phone: typed });
    expect(errors).toEqual([]);
    expect(dto.phone).toBe(stored);
  });

  it.each([['0112345678'], ['98765432'], ['+96655123456'], [''], [551234567], [null]])(
    'refuses %j with the isPhone rule',
    (typed) => {
      const { errors } = check({ phone: typed });
      expect(errors.map((e) => e.property)).toEqual(['phone']);
      expect(Object.keys(errors[0]!.constraints ?? {})).toEqual([IS_PHONE]);
    },
  );

  it('checks each number of a list', () => {
    const { dto, errors } = check({ phone: '0551234567', more: ['+971501234567', '0561234567'] });
    expect(errors).toEqual([]);
    expect(dto.more).toEqual(['+971501234567', '+966561234567']);
    expect(check({ phone: '0551234567', more: ['x'] }).errors[0]!.property).toBe('more');
  });
});
