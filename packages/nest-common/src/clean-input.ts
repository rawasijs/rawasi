import { HttpStatus, Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';
import { BASE_ERROR_CODES, cleanText, latinNumeric } from '@rawasi/shared';
import { AppError } from './app-error';

/** Keys whose values are kept exactly as typed: a password with a stray mark is still that password. */
const RAW_KEYS = /pass(word)?|secret/i;

/** Deeper than any form or document goes. Past it a body is only meant to exhaust the stack. */
const MAX_DEPTH = 100;

/**
 * A request's text as the app keeps it: every string in the body, query and route parameters
 * cleaned (`cleanText`: NFC, direction marks and zero-width spaces gone, trimmed) and, when it is
 * made only of digits and their marks, given Latin digits (`latinNumeric`: «١٢٣» validates as
 * `123`). Values under keys like `password` or `secret` are left untouched. What is nested more than
 * a hundred levels deep is refused (400 BAD_REQUEST).
 */
export function cleanInput(value: unknown): unknown {
  return clean(value, 0);
}

function clean(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return latinNumeric(cleanText(value));
  if (depth > MAX_DEPTH)
    throw AppError.of(HttpStatus.BAD_REQUEST, BASE_ERROR_CODES.BAD_REQUEST, 'Nested too deep');
  if (Array.isArray(value)) return value.map((item) => clean(item, depth + 1));
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value) as unknown;
    if (proto !== Object.prototype && proto !== null) return value;
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, RAW_KEYS.test(k) ? v : clean(v, depth + 1)]),
    );
  }
  return value;
}

/** `cleanInput` on the body, query and route parameters, before validation (`setupApp({ cleanInput: true })`). */
@Injectable()
export class CleanInputPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    return metadata.type === 'custom' ? value : cleanInput(value);
  }
}
