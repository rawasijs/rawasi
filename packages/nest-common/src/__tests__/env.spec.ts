import 'reflect-metadata';
import { IsInt, IsString, IsUrl, Min } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { createEnvValidator } from '../env';

class Env {
  @IsUrl({ require_tld: false, protocols: ['postgres', 'postgresql'] })
  DATABASE_URL!: string;

  @IsInt()
  @Min(1)
  PORT!: number;

  @IsString()
  JWT_SECRET!: string;
}

const validate = createEnvValidator(Env);

describe('createEnvValidator', () => {
  it('converts and returns a valid environment', () => {
    const env = validate({
      DATABASE_URL: 'postgres://localhost/db',
      PORT: '3000',
      JWT_SECRET: 'x',
    });
    expect(env.PORT).toBe(3000);
  });

  it('names every bad or missing value at once', () => {
    expect(() => validate({ PORT: '0' })).toThrow(/DATABASE_URL[\s\S]*PORT[\s\S]*JWT_SECRET/);
  });
});
