import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorItem } from '@rawasi/shared';

/**
 * What services throw: a status plus one or more coded errors. The exception filter builds the
 * body from it.
 *
 *   throw AppError.of(HttpStatus.CONFLICT, ERROR_CODES.ALREADY_EXISTS, 'Email is taken', { field: 'email' });
 */
export class AppError<C extends string = string> extends HttpException {
  constructor(
    status: HttpStatus,
    readonly items: ApiErrorItem<C>[],
  ) {
    super({ errors: items }, status);
  }

  static of<C extends string>(
    status: HttpStatus,
    code: C,
    message: string,
    extra: { field?: string; meta?: Record<string, unknown> } = {},
  ): AppError<C> {
    return new AppError(status, [{ code, message, ...extra }]);
  }

  static notFound<C extends string>(code: C, message: string): AppError<C> {
    return AppError.of(HttpStatus.NOT_FOUND, code, message);
  }

  static conflict<C extends string>(code: C, message: string, field?: string): AppError<C> {
    return AppError.of(HttpStatus.CONFLICT, code, message, field ? { field } : {});
  }

  static forbidden<C extends string>(code: C, message: string): AppError<C> {
    return AppError.of(HttpStatus.FORBIDDEN, code, message);
  }
}

/** The AppError class seen through one project's error codes (see `appErrorFor`). */
export interface AppErrorClass<C extends string> {
  new (status: HttpStatus, items: ApiErrorItem<C>[]): AppError<C>;
  of(
    status: HttpStatus,
    code: C,
    message: string,
    extra?: { field?: string; meta?: Record<string, unknown> },
  ): AppError<C>;
  notFound(code: C, message: string): AppError<C>;
  conflict(code: C, message: string, field?: string): AppError<C>;
  forbidden(code: C, message: string): AppError<C>;
  readonly prototype: AppError<C>;
}

/**
 * The same AppError class, typed so only the project's own codes compile:
 *
 *   export const AppError = appErrorFor<ErrorCode>();
 *   export type AppError = SharedAppError<ErrorCode>;
 *
 * It is the very same class at runtime, so `instanceof` and the filter keep working.
 */
export function appErrorFor<C extends string>(): AppErrorClass<C> {
  return AppError;
}
