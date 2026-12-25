import { normalizePhone } from '@rawasi/shared';
import { Transform } from 'class-transformer';
import { ValidateBy, buildMessage, type ValidationOptions } from 'class-validator';

/** The rule a failed number reports in its field error's `meta.rule`. */
export const IS_PHONE = 'isPhone';

const normalize = (value: unknown): unknown =>
  typeof value === 'string' ? (normalizePhone(value) ?? value) : value;

/**
 * A phone number from any country: a Saudi mobile in any of its local forms, or a number with its
 * country's code. It reaches the handler as `+966551234567` or `+971501234567`; anything else is a
 * field error with the rule `isPhone`. For what the public writes; where only Saudi mobiles are
 * served (an SMS code), `@IsSaudiMobile()`. Needs the ValidationPipe's `transform: true` (`setupApp`
 * sets it). Add `@IsOptional()` for an optional number, and `{ each: true }` for a list of them.
 */
export function IsPhone(options?: ValidationOptions): PropertyDecorator {
  const transform = Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map(normalize) : normalize(value),
  );
  const validate = ValidateBy(
    {
      name: IS_PHONE,
      validator: {
        validate: (value: unknown) => typeof value === 'string' && normalizePhone(value) === value,
        defaultMessage: buildMessage(
          (each) =>
            `${each}$property must be a phone number: a Saudi mobile like 0551234567, or another country's with its code, like +971501234567`,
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
