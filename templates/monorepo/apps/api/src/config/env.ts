import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { createEnvValidator } from '@rawasi/nest-common';

const list = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : value;

/** Every setting, checked at start: the app refuses to boot on a missing or bad value. */
export class Env {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT = 3000;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  ACCESS_TOKEN_MINUTES = 15;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  REFRESH_TOKEN_DAYS = 7;

  @IsOptional()
  @Transform(list)
  @IsString({ each: true })
  CORS_ORIGINS: string[] = [];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  TRUST_PROXY_HOPS?: number;

  /** `bullmq` (Redis) wherever the app runs for real; `inline` runs jobs in process, without Redis. */
  @IsIn(['bullmq', 'inline'])
  JOBS_DRIVER: 'bullmq' | 'inline' = 'inline';

  /** Required with JOBS_DRIVER=bullmq: redis://[:password@]host:6379[/db] */
  @IsOptional()
  @IsString()
  REDIS_URL?: string;
}

/** The validated settings, injected where needed (never `process.env` in a feature file). */
export const ENV = Symbol('ENV');

export const loadEnv = (raw: Record<string, unknown> = process.env): Env =>
  createEnvValidator(Env)(raw);
