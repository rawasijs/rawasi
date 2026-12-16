import { isSaudiId, normalizeSaudiIban, normalizeSaudiId, type SaudiIdKind } from '@rawasi/shared';
import { Transform } from 'class-transformer';
import { ValidateBy, buildMessage, type ValidationOptions } from 'class-validator';

/** The rules a failed number reports in its field error's `meta.rule`. */
export const IS_SAUDI_ID = 'isSaudiId';
export const IS_SAUDI_IBAN = 'isSaudiIban';

/** Normalizes the value (each value of a list), then checks the normalized form. */
function normalizedRule(
  name: string,
  normalize: (value: string) => string | null,
  holds: (value: string) => boolean,
  describe: string,
  options: ValidationOptions | undefined,
): PropertyDecorator {
  const one = (value: unknown): unknown =>
    typeof value === 'string' ? (normalize(value) ?? value) : value;
  const transform = Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map(one) : one(value),
  );
  const validate = ValidateBy(
    {
      name,
      validator: {
        validate: (value: unknown) => typeof value === 'string' && holds(value),
        defaultMessage: buildMessage((each) => `${each}$property must be ${describe}`, options),
      },
    },
    options,
  );
  return (target, key) => {
    transform(target, key);
    validate(target, key);
  };
}

const ID_DESCRIPTIONS: Readonly<Record<SaudiIdKind | 'any', string>> = {
  any: 'a Saudi national ID or Iqama number',
  citizen: 'a Saudi national ID',
  resident: 'an Iqama number',
};

/**
 * A Saudi national ID or Iqama number (with `kind`, only that one). Spaces and Arabic-Indic
 * digits are accepted; it reaches the handler as ten Latin digits. Anything else is a field error
 * with the rule `isSaudiId`. Needs the ValidationPipe's `transform: true` (`setupApp` sets it).
 */
export function IsSaudiId(kind?: SaudiIdKind, options?: ValidationOptions): PropertyDecorator {
  return normalizedRule(
    IS_SAUDI_ID,
    normalizeSaudiId,
    (value) => /^\d{10}$/.test(value) && isSaudiId(value, kind),
    ID_DESCRIPTIONS[kind ?? 'any'],
    options,
  );
}

/**
 * A Saudi IBAN. Spaces, dashes, lower case and Arabic-Indic digits are accepted; it reaches the
 * handler as `SA` and 22 characters, check digits checked. Anything else is a field error with the
 * rule `isSaudiIban`.
 */
export function IsSaudiIban(options?: ValidationOptions): PropertyDecorator {
  return normalizedRule(
    IS_SAUDI_IBAN,
    normalizeSaudiIban,
    (value) => normalizeSaudiIban(value) === value,
    'a Saudi IBAN, like SA03 8000 0000 6080 1016 7519',
    options,
  );
}
