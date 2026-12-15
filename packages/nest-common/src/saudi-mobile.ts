import { normalizeSaudiMobile } from '@rawasi/shared';
import { Transform } from 'class-transformer';
import { ValidateBy, buildMessage, type ValidationOptions } from 'class-validator';

/** The rule a failed number reports in its field error's `meta.rule`. */
export const IS_SAUDI_MOBILE = 'isSaudiMobile';

const E164_SAUDI_MOBILE = /^\+9665\d{8}$/;

const normalize = (value: unknown): unknown =>
  typeof value === 'string' ? (normalizeSaudiMobile(value) ?? value) : value;

/**
 * A Saudi mobile number. Whatever way it is typed (`0551234567`, `+966 55 123 4567`,
 * `00966551234567`, Arabic-Indic digits) it reaches the handler as `+966551234567`; anything
 * else is a field error with the rule `isSaudiMobile`. Needs the ValidationPipe's
 * `transform: true` (`setupApp` sets it). Add `@IsOptional()` for an optional number, and
 * `{ each: true }` for a list of them.
 */
export function IsSaudiMobile(options?: ValidationOptions): PropertyDecorator {
  const transform = Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map(normalize) : normalize(value),
  );
  const validate = ValidateBy(
    {
      name: IS_SAUDI_MOBILE,
      validator: {
        validate: (value: unknown) => typeof value === 'string' && E164_SAUDI_MOBILE.test(value),
        defaultMessage: buildMessage(
          (each) => `${each}$property must be a Saudi mobile number, like 0551234567`,
          options,
        ),
      },
    },
    options,
  );
  return (target, key) => {
    transform(target, key);
    validate(target, key);
  };
}
