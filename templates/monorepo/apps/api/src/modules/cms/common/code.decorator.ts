import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, Matches } from 'class-validator';

/**
 * A code the site writes in its pages: letters, digits and a few signs, so it is only a code. `read`
 * finds it in what was pasted: a platform gives its whole snippet, not the code alone.
 */
export const Code =
  ({ shape, example }: { shape: RegExp; example: string }, read: (pasted: string) => string) =>
  (target: object, key: string) => {
    ApiPropertyOptional({ type: String, nullable: true, example })(target, key);
    IsOptional()(target, key);
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? read(value) || null : value,
    )(target, key);
    Matches(shape, { message: `This is not a code like ${example}` })(target, key);
  };
