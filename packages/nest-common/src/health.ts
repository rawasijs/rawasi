import {
  applyDecorators,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Res,
  type Type,
} from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';

/** A readiness check: resolves when the dependency answers (a `SELECT 1`, a Redis `PING`). */
export type HealthCheck = () => Promise<unknown>;

export interface HealthControllerOptions {
  checks: Record<string, HealthCheck>;
  /** Route (default `health`). */
  path?: string;
  /** Milliseconds each check may take (default 3000). */
  timeoutMs?: number;
  /**
   * Decorators for the controller, e.g. the project's `Public()` so the global auth guard lets
   * the load balancer in.
   */
  decorators?: ClassDecorator[];
}

interface ResponseLike {
  status(code: number): unknown;
}

/**
 * `GET /health` (alive: the process answers) and `GET /health/ready` (every check passes, else
 * 503). Answers only say ok/error per check, never why: details go to the logs.
 */
export function createHealthController(options: HealthControllerOptions): Type<unknown> {
  const timeout = options.timeoutMs ?? 3000;

  @ApiTags('health')
  @Controller(options.path ?? 'health')
  @applyDecorators(...(options.decorators ?? []))
  class HealthController {
    @Get()
    @ApiOkResponse({ description: 'The process is alive' })
    live() {
      return { status: 'ok' };
    }

    @Get('ready')
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ description: 'Every dependency answers' })
    @ApiServiceUnavailableResponse({ description: 'A dependency does not answer' })
    async ready(@Res({ passthrough: true }) res: ResponseLike) {
      const entries = await Promise.all(
        Object.entries(options.checks).map(async ([name, check]) => {
          try {
            await Promise.race([
              check(),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error('timeout')), timeout).unref?.(),
              ),
            ]);
            return [name, 'ok'] as const;
          } catch {
            return [name, 'error'] as const;
          }
        }),
      );
      const ok = entries.every(([, s]) => s === 'ok');
      if (!ok) res.status(HttpStatus.SERVICE_UNAVAILABLE);
      return { status: ok ? 'ok' : 'error', checks: Object.fromEntries(entries) };
    }
  }
  return HealthController;
}
