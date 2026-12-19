import { Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';
import { cleanText, latinNumeric } from '@rawasi/shared';

/** Keys whose values are kept exactly as typed: a password with a stray mark is still that password. */
const RAW_KEYS = /pass(word)?|secret/i;

/**
 * A request's text as the app keeps it: every string in the body, query and route parameters
 * cleaned (`cleanText`: NFC, direction marks and zero-width spaces gone, trimmed) and, when it is
 * made only of digits and their marks, given Latin digits (`latinNumeric`: «١٢٣» validates as
 * `123`). Values under keys like `password` or `secret` are left untouched.
 */
export function cleanInput(value: unknown): unknown {
  if (typeof value === 'string') return latinNumeric(cleanText(value));
  if (Array.isArray(value)) return value.map(cleanInput);
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value) as unknown;
    if (proto !== Object.prototype && proto !== null) return value;
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, RAW_KEYS.test(k) ? v : cleanInput(v)]),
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
