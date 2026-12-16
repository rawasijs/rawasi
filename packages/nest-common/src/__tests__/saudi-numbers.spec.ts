import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsOptional, validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { IS_SAUDI_IBAN, IS_SAUDI_ID, IsSaudiIban, IsSaudiId } from '../saudi-numbers';

// Made-up numbers whose check digits hold. Never a real person's.
const CITIZEN = '1012345672';
const RESIDENT = '2456789011';
const IBAN = 'SA0380000000608010167519';

class PersonDto {
  @IsSaudiId()
  id!: string;

  @IsOptional()
  @IsSaudiId('resident')
  iqama?: string | null;

  @IsOptional()
  @IsSaudiIban()
  iban?: string | null;

  @IsOptional()
  @IsSaudiIban({ each: true })
  more?: string[];
}

const check = (plain: object) => {
  const dto = plainToInstance(PersonDto, { id: CITIZEN, ...plain });
  return { dto, errors: validateSync(dto) };
};

describe('IsSaudiId', () => {
  it.each([CITIZEN, RESIDENT, '١٠١٢٣٤٥٦٧٢', ' 1012 345 672 '])(
    'accepts %s as ten digits',
    (typed) => {
      const { dto, errors } = check({ id: typed });
      expect(errors).toEqual([]);
      expect(dto.id).toMatch(/^\d{10}$/);
    },
  );

  it.each([['1012345673'], ['3012345678'], ['abc'], [''], [1012345672], [null]])(
    'refuses %s with the rule isSaudiId',
    (value) => {
      const { errors } = check({ id: value });
      expect(errors[0]?.property).toBe('id');
      expect(Object.keys(errors[0]?.constraints ?? {})).toEqual([IS_SAUDI_ID]);
      expect(errors[0]?.constraints?.[IS_SAUDI_ID]).toBe(
        'id must be a Saudi national ID or Iqama number',
      );
    },
  );

  it('takes only the kind it is given', () => {
    expect(check({ iqama: RESIDENT }).errors).toEqual([]);
    const { errors } = check({ iqama: CITIZEN });
    expect(errors[0]?.constraints?.[IS_SAUDI_ID]).toBe('iqama must be an Iqama number');
  });
});

describe('IsSaudiIban', () => {
  it.each([IBAN, 'sa03 8000 0000 6080 1016 7519', 'SA03-8000-0000-6080-1016-7519'])(
    'turns %s into SA0380000000608010167519',
    (typed) => {
      const { dto, errors } = check({ iban: typed });
      expect(errors).toEqual([]);
      expect(dto.iban).toBe(IBAN);
    },
  );

  it('refuses an IBAN whose check digits do not hold', () => {
    const { errors } = check({ iban: 'SA0480000000608010167519' });
    expect(errors[0]?.property).toBe('iban');
    expect(errors[0]?.constraints?.[IS_SAUDI_IBAN]).toBe(
      'iban must be a Saudi IBAN, like SA03 8000 0000 6080 1016 7519',
    );
  });

  it('checks each IBAN of a list', () => {
    const ok = check({ more: ['sa03 8000 0000 6080 1016 7519'] });
    expect(ok.errors).toEqual([]);
    expect(ok.dto.more).toEqual([IBAN]);
    const { errors } = check({ more: [IBAN, 'SA00'] });
    expect(errors[0]?.constraints?.[IS_SAUDI_IBAN]).toBe(
      'each value in more must be a Saudi IBAN, like SA03 8000 0000 6080 1016 7519',
    );
  });
});
