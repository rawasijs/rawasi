import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

type Constructor<T> = new () => T;

/**
 * Validates `process.env` against a class with class-validator rules, at start-up. The app
 * refuses to start on a missing or bad value and names every one at once.
 *
 *   ConfigModule.forRoot({ validate: createEnvValidator(Env) })
 */
export function createEnvValidator<T extends object>(schema: Constructor<T>) {
  return (raw: Record<string, unknown>): T => {
    const env = plainToInstance(schema, raw, { enableImplicitConversion: true });
    const errors = validateSync(env, { skipMissingProperties: false, whitelist: false });
    if (errors.length > 0) {
      const lines = errors.map(
        (e) => `  ${e.property}: ${Object.values(e.constraints ?? {}).join('; ')}`,
      );
      throw new Error(`Invalid environment:\n${lines.join('\n')}`);
    }
    return env;
  };
}
