import { HttpStatus, type ValidationError } from '@nestjs/common';
import { BASE_ERROR_CODES, type ApiErrorItem } from '@rawasi/shared';
import { AppError } from './app-error';

function flatten(errors: ValidationError[], parent = ''): ApiErrorItem[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own: ApiErrorItem[] = Object.entries(e.constraints ?? {}).map(([rule, message]) => ({
      code:
        rule === 'whitelistValidation'
          ? BASE_ERROR_CODES.BAD_REQUEST
          : BASE_ERROR_CODES.VALIDATION_ERROR,
      field,
      message,
      meta: { rule },
    }));
    return [...own, ...flatten(e.children ?? [], field)];
  });
}

/** ValidationPipe `exceptionFactory`: one coded error per failed rule, each with its field path. */
export function validationExceptionFactory(errors: ValidationError[]): AppError {
  return new AppError(HttpStatus.BAD_REQUEST, flatten(errors));
}
